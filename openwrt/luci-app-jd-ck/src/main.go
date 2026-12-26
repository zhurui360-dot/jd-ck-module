// jd-ck: lightweight MITM capture of JD CK on OpenWrt.
// Only api.m.jd.com and qiwei-front.jdl.com are decrypted (SNI sniffing);
// every other TLS connection is passed through untouched.
package main

import (
	"bufio"
	"bytes"
	"crypto/rand"
	"crypto/rsa"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/json"
	"encoding/pem"
	"flag"
	"fmt"
	"io"
	"log"
	"math/big"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

const version = "0.0.002"

var targetHosts = map[string]bool{
	"api.m.jd.com":        true,
	"qiwei-front.jdl.com": true,
}

type Config struct {
	Listen     string
	Panel      string // daidai | qinglong
	PanelURL   string
	AppKey     string // daidai app_key / qinglong client_id
	AppSecret  string // daidai app_secret / qinglong client_secret
	TGToken    string
	TGChat     string
	PushToken  string
	PushChan   string
	WebhookURL string
	DataDir    string
}

var cfg Config

func uciGet(key, def string) string {
	out, err := runUCI(key)
	if err != nil || strings.TrimSpace(out) == "" {
		return def
	}
	return strings.TrimSpace(out)
}

func main() {
	flag.Parse()
	cfg = Config{
		Listen:     uciGet("listen_port", "7893"),
		Panel:      uciGet("panel", "daidai"),
		PanelURL:   strings.TrimRight(uciGet("panel_url", ""), "/"),
		AppKey:     uciGet("app_key", ""),
		AppSecret:  uciGet("app_secret", ""),
		TGToken:    uciGet("tg_token", ""),
		TGChat:     uciGet("tg_chat", ""),
		PushToken:  uciGet("pushplus_token", ""),
		PushChan:   uciGet("pushplus_channel", ""),
		WebhookURL: uciGet("webhook_url", ""),
		DataDir:    uciGet("data_dir", "/etc/jd-ck"),
	}
	if len(os.Args) > 1 && os.Args[1] == "version" {
		fmt.Println(version)
		return
	}
	if len(os.Args) > 1 && os.Args[1] == "genca" {
		if err := ensureCA(); err != nil {
			log.Fatal(err)
		}
		fmt.Println(filepath.Join(cfg.DataDir, "ca.crt"))
		return
	}
	if err := ensureCA(); err != nil {
		log.Fatalf("CA: %v", err)
	}
	loadState()
	ln, err := net.Listen("tcp", ":"+cfg.Listen)
	if err != nil {
		log.Fatal(err)
	}
	log.Printf("jd-ck %s listening on :%s panel=%s", version, cfg.Listen, cfg.Panel)
	for {
		c, err := ln.Accept()
		if err != nil {
			continue
		}
		go handle(c)
	}
}

// ---------- SNI sniffing / passthrough ----------

func handle(client net.Conn) {
	defer client.Close()
	client.SetDeadline(time.Now().Add(30 * time.Second))
	hello, sni, err := sniffSNI(client)
	if err != nil {
		return
	}
	if !targetHosts[sni] {
		// Passthrough: dial original destination (SNI host:443).
		up, err := net.DialTimeout("tcp", net.JoinHostPort(sni, "443"), 10*time.Second)
		if err != nil {
			return
		}
		defer up.Close()
		up.Write(hello)
		client.SetDeadline(time.Time{})
		go io.Copy(up, client)
		io.Copy(client, up)
		return
	}
	mitm(client, hello, sni)
}

// sniffSNI reads the TLS ClientHello, returns raw bytes + SNI host.
func sniffSNI(c net.Conn) ([]byte, string, error) {
	head := make([]byte, 5)
	if _, err := io.ReadFull(c, head); err != nil {
		return nil, "", err
	}
	if head[0] != 0x16 {
		return nil, "", fmt.Errorf("not TLS")
	}
	n := int(head[3])<<8 | int(head[4])
	if n <= 0 || n > 65535 {
		return nil, "", fmt.Errorf("bad record")
	}
	body := make([]byte, n)
	if _, err := io.ReadFull(c, body); err != nil {
		return nil, "", err
	}
	return append(head, body...), parseSNI(body), nil
}

func parseSNI(b []byte) string {
	// ClientHello: handshake(4) version(2) random(32) session_id(1+n)
	// cipher_suites(2+n) compression(1+n) extensions(2+n)
	if len(b) < 42 || b[0] != 0x01 {
		return ""
	}
	p := 4 + 2 + 32
	if p >= len(b) {
		return ""
	}
	p += 1 + int(b[p])
	if p+2 > len(b) {
		return ""
	}
	p += 2 + (int(b[p])<<8 | int(b[p+1]))
	if p >= len(b) {
		return ""
	}
	p += 1 + int(b[p])
	if p+2 > len(b) {
		return ""
	}
	p += 2
	for p+4 <= len(b) {
		typ := int(b[p])<<8 | int(b[p+1])
		ln := int(b[p+2])<<8 | int(b[p+3])
		p += 4
		if p+ln > len(b) {
			return ""
		}
		if typ == 0 && ln > 5 { // server_name
			q := p + 2 // list length
			if q+3 <= p+ln && b[q] == 0 {
				hl := int(b[q+1])<<8 | int(b[q+2])
				if q+3+hl <= p+ln {
					return string(b[q+3 : q+3+hl])
				}
			}
		}
		p += ln
	}
	return ""
}

// ---------- MITM ----------

type prefixConn struct {
	net.Conn
	r io.Reader
}

func (p *prefixConn) Read(b []byte) (int, error) { return p.r.Read(b) }

func mitm(client net.Conn, hello []byte, host string) {
	cert, err := leafCert(host)
	if err != nil {
		log.Printf("cert %s: %v", host, err)
		return
	}
	tlsCfg := &tls.Config{
		Certificates: []tls.Certificate{cert},
		NextProtos:   []string{"http/1.1"},
	}
	pc := &prefixConn{Conn: client, r: io.MultiReader(bytes.NewReader(hello), client)}
	tc := tls.Server(pc, tlsCfg)
	if err := tc.Handshake(); err != nil {
		log.Printf("handshake %s: %v", host, err)
		return
	}
	defer tc.Close()
	// Upstream real connection.
	up, err := tls.DialWithDialer(&net.Dialer{Timeout: 10 * time.Second}, "tcp",
		net.JoinHostPort(host, "443"), &tls.Config{ServerName: host, NextProtos: []string{"http/1.1"}})
	if err != nil {
		log.Printf("upstream %s: %v", host, err)
		return
	}
	defer up.Close()
	// Request loop: read request, capture, forward, relay response.
	br := bufio.NewReader(tc)
	ubr := bufio.NewReader(up)
	for {
		tc.SetDeadline(time.Now().Add(60 * time.Second))
		req, err := http.ReadRequest(br)
		if err != nil {
			return
		}
		body, _ := io.ReadAll(io.LimitReader(req.Body, 1<<20))
		req.Body.Close()
		go capture(host, req, body)
		req.RequestURI = ""
		req.Body = io.NopCloser(bytes.NewReader(body))
		req.ContentLength = int64(len(body))
		if err := req.Write(up); err != nil {
			return
		}
		resp, err := http.ReadResponse(ubr, req)
		if err != nil {
			return
		}
		resp.Write(tc)
		resp.Body.Close()
		if req.Close || resp.Close {
			return
		}
	}
}

// ---------- CA ----------

var (
	caCert *x509.Certificate
	caKey  *rsa.PrivateKey
	leafMu sync.Mutex
	leaves = map[string]tls.Certificate{}
)

func ensureCA() error {
	os.MkdirAll(cfg.DataDir, 0700)
	crtPath := filepath.Join(cfg.DataDir, "ca.crt")
	keyPath := filepath.Join(cfg.DataDir, "ca.key")
	if cb, err := os.ReadFile(crtPath); err == nil {
		if kb, err := os.ReadFile(keyPath); err == nil {
			blk, _ := pem.Decode(cb)
			c, err1 := x509.ParseCertificate(blk.Bytes)
			kblk, _ := pem.Decode(kb)
			k, err2 := x509.ParsePKCS1PrivateKey(kblk.Bytes)
			if err1 == nil && err2 == nil {
				caCert, caKey = c, k
				return nil
			}
		}
	}
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		return err
	}
	tmpl := &x509.Certificate{
		SerialNumber:          big.NewInt(time.Now().Unix()),
		Subject:               pkix.Name{CommonName: "jd-ck MITM CA", Organization: []string{"jd-ck"}},
		NotBefore:             time.Now().Add(-time.Hour),
		NotAfter:              time.Now().AddDate(10, 0, 0),
		IsCA:                  true,
		KeyUsage:              x509.KeyUsageCertSign | x509.KeyUsageDigitalSignature,
		BasicConstraintsValid: true,
	}
	der, err := x509.CreateCertificate(rand.Reader, tmpl, tmpl, &key.PublicKey, key)
	if err != nil {
		return err
	}
	os.WriteFile(crtPath, pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der}), 0644)
	os.WriteFile(keyPath, pem.EncodeToMemory(&pem.Block{Type: "RSA PRIVATE KEY", Bytes: x509.MarshalPKCS1PrivateKey(key)}), 0600)
	caCert, _ = x509.ParseCertificate(der)
	caKey = key
	log.Printf("generated CA at %s", crtPath)
	return nil
}

func leafCert(host string) (tls.Certificate, error) {
	leafMu.Lock()
	defer leafMu.Unlock()
	if c, ok := leaves[host]; ok {
		return c, nil
	}
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		return tls.Certificate{}, err
	}
	serial, _ := rand.Int(rand.Reader, big.NewInt(1<<62))
	tmpl := &x509.Certificate{
		SerialNumber: serial,
		Subject:      pkix.Name{CommonName: host},
		DNSNames:     []string{host},
		NotBefore:    time.Now().Add(-time.Hour),
		NotAfter:     time.Now().AddDate(1, 0, 0),
		KeyUsage:     x509.KeyUsageDigitalSignature | x509.KeyUsageKeyEncipherment,
	}
	tmpl.ExtKeyUsage = []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}
	der, err := x509.CreateCertificate(rand.Reader, tmpl, caCert, &key.PublicKey, caKey)
	if err != nil {
		return tls.Certificate{}, err
	}
	c := tls.Certificate{Certificate: [][]byte{der, caCert.Raw}, PrivateKey: key}
	leaves[host] = c
	return c, nil
}

// ---------- Capture / merge ----------

type Account struct {
	Fields    map[string]string `json:"fields"`
	LastKey   string            `json:"last_key"`
	LastUp    int64             `json:"last_up"`
	UpdatedAt int64             `json:"updated_at"`
}

type State struct {
	Accounts   map[string]*Account `json:"accounts"`
	UnionID    string              `json:"union_id"`
	UnionIDAt  int64               `json:"union_id_at"`
	UnionDone  map[string]string   `json:"union_done"` // pt_pin -> unionId already written
}

var (
	stMu  sync.Mutex
	state = State{Accounts: map[string]*Account{}, UnionDone: map[string]string{}}
	// 20s concurrency lock for uploads
	upMu      sync.Mutex
	lastUpTry time.Time
)

func statePath() string { return filepath.Join(cfg.DataDir, "state.json") }

func loadState() {
	if b, err := os.ReadFile(statePath()); err == nil {
		json.Unmarshal(b, &state)
		if state.Accounts == nil {
			state.Accounts = map[string]*Account{}
		}
		if state.UnionDone == nil {
			state.UnionDone = map[string]string{}
		}
	}
}

func saveState() {
	b, _ := json.MarshalIndent(state, "", " ")
	os.WriteFile(statePath(), b, 0600)
	// Masked account list for LuCI.
	type row struct {
		Pin       string `json:"pin"`
		UpdatedAt int64  `json:"updated_at"`
		Fields    int    `json:"fields"`
	}
	rows := []row{}
	for pin, a := range state.Accounts {
		rows = append(rows, row{maskPin(pin), a.UpdatedAt, len(a.Fields)})
	}
	sort.Slice(rows, func(i, j int) bool { return rows[i].Pin < rows[j].Pin })
	ab, _ := json.Marshal(rows)
	os.WriteFile(filepath.Join(cfg.DataDir, "accounts.json"), ab, 0644)
}

func maskPin(pin string) string {
	r := []rune(pin)
	if len(r) <= 4 {
		return pin[:1] + "***"
	}
	return string(r[:2]) + "***" + string(r[len(r)-2:])
}

var (
	rePtKey = regexp.MustCompile(`pt_key=([^;&\s]+)`)
	rePtPin = regexp.MustCompile(`pt_pin=([^;&\s]+)`)
)

func capture(host string, req *http.Request, body []byte) {
	if host == "qiwei-front.jdl.com" {
		if strings.Contains(req.URL.Path, "/jingxiaoge/lottery/signIn") ||
			strings.Contains(req.URL.Path, "/jingxiaoge/lottery/join") {
			captureUnionID(body)
		}
		return
	}
	ua := req.Header.Get("User-Agent")
	if !strings.HasPrefix(ua, "jdapp;") {
		return // WeChat mini-program etc: drop, never overwrite App CK
	}
	cookie := req.Header.Get("Cookie")
	km := rePtKey.FindStringSubmatch(cookie)
	pm := rePtPin.FindStringSubmatch(cookie)
	if km == nil || pm == nil {
		return
	}
	pin, _ := url.QueryUnescape(pm[1])
	fields := extractFields(req, body, ua, km[1], pin)

	stMu.Lock()
	acc := state.Accounts[pin]
	if acc == nil {
		acc = &Account{Fields: map[string]string{}}
		state.Accounts[pin] = acc
	}
	for k, v := range fields {
		if v != "" {
			acc.Fields[k] = v
		}
	}
	acc.UpdatedAt = time.Now().Unix()
	// unionId pending within 30 min -> write for this account.
	unionPending := state.UnionID != "" && time.Now().Unix()-state.UnionIDAt < 1800 &&
		state.UnionDone[pin] != state.UnionID
	unionID := state.UnionID
	saveState()
	stMu.Unlock()

	maybeUpload(pin, acc)
	if unionPending {
		if err := uploadUnionID(pin, unionID); err == nil {
			stMu.Lock()
			state.UnionDone[pin] = unionID
			saveState()
			stMu.Unlock()
			notify("✅ 京东 CK 已更新", fmt.Sprintf("账号：%s\n参数：KDXG_UNIONID 已写入\n时间：%s",
				maskPin(pin), time.Now().Format("2006-01-02 15:04:05")))
		}
	}
}

func captureUnionID(body []byte) {
	var m map[string]interface{}
	if json.Unmarshal(body, &m) != nil {
		// form-encoded fallback
		vals, err := url.ParseQuery(string(body))
		if err != nil {
			return
		}
		if v := vals.Get("unionId"); v != "" {
			setUnionID(v)
		}
		return
	}
	if v, ok := m["unionId"].(string); ok && v != "" {
		setUnionID(v)
	}
}

func setUnionID(v string) {
	stMu.Lock()
	state.UnionID = v
	state.UnionIDAt = time.Now().Unix()
	saveState()
	stMu.Unlock()
	log.Printf("unionId cached")
	notify("✅ 京东 CK 已更新", "参数：快递小哥 unionId 已缓存，30 分钟内打开京东 App 自动写入\n时间："+time.Now().Format("2006-01-02 15:04:05"))
}

func extractFields(req *http.Request, body []byte, ua, ptKey, pin string) map[string]string {
	f := map[string]string{"pt_key": ptKey, "pt_pin": pin, "User-Agent": ua}
	// Query + body params (JSON or form), plus tttparams fallback.
	params := map[string]string{}
	for k, vs := range req.URL.Query() {
		if len(vs) > 0 {
			params[k] = vs[0]
		}
	}
	var jm map[string]interface{}
	if json.Unmarshal(body, &jm) == nil {
		flatten("", jm, params)
	} else if vals, err := url.ParseQuery(string(body)); err == nil {
		for k, vs := range vals {
			if len(vs) > 0 {
				params[k] = vs[0]
			}
		}
	}
	if tp := params["tttparams"]; tp != "" {
		var tm map[string]interface{}
		if json.Unmarshal([]byte(tp), &tm) == nil {
			flatten("", tm, params)
		}
	}
	for _, k := range []string{"uuid", "x-api-eid-token", "wg-sdk-token", "d_brand", "d_model",
		"osVersion", "build", "clientVersion", "area", "lng", "lat"} {
		if v := params[k]; v != "" {
			f[k] = v
		}
	}
	if v := req.Header.Get("x-api-eid-token"); v != "" {
		f["x-api-eid-token"] = v
	}
	if u := f["uuid"]; u != "" {
		f["uuid"] = normalizeUUID(u)
	}
	return f
}

func flatten(prefix string, m map[string]interface{}, out map[string]string) {
	for k, v := range m {
		switch t := v.(type) {
		case string:
			if _, ok := out[k]; !ok {
				out[k] = t
			}
		case float64:
			if _, ok := out[k]; !ok {
				out[k] = strconv.FormatFloat(t, 'f', -1, 64)
			}
		case map[string]interface{}:
			flatten(k, t, out)
		}
	}
}

func normalizeUUID(u string) string {
	u = strings.ReplaceAll(u, "-", "")
	if len(u) > 32 {
		u = u[:32]
	}
	return u
}

var fieldOrder = []string{"pt_key", "pt_pin", "User-Agent", "uuid", "x-api-eid-token",
	"wg-sdk-token", "d_brand", "d_model", "osVersion", "build", "clientVersion", "area", "lng", "lat"}

func buildCK(acc *Account) string {
	parts := []string{}
	for _, k := range fieldOrder {
		if v := acc.Fields[k]; v != "" {
			parts = append(parts, k+"="+v+";")
		}
	}
	return strings.Join(parts, "")
}

// ---------- Upload ----------

func maybeUpload(pin string, acc *Account) {
	// 20s concurrency lock.
	upMu.Lock()
	if time.Since(lastUpTry) < 20*time.Second {
		upMu.Unlock()
		return
	}
	lastUpTry = time.Now()
	upMu.Unlock()

	stMu.Lock()
	unchanged := acc.LastKey == acc.Fields["pt_key"] && acc.LastKey != "" &&
		time.Now().Unix()-acc.LastUp < 6*3600
	ck := buildCK(acc)
	stMu.Unlock()
	if unchanged {
		notifyThrottled(pin, "♻️ 京东 CK 未变化", pin)
		return
	}
	if cfg.PanelURL == "" || cfg.AppKey == "" {
		log.Printf("panel not configured, skip upload")
		return
	}
	err := panelUpsert("JD_COOKIE", ck, pin)
	now := time.Now().Format("2006-01-02 15:04:05")
	if err != nil {
		log.Printf("upload %s: %v", maskPin(pin), err)
		notify("❌ 京东 CK 上传失败", fmt.Sprintf("账号：%s\n面板：%s\n错误：%v\n时间：%s", maskPin(pin), cfg.Panel, err, now))
		return
	}
	stMu.Lock()
	acc.LastKey = acc.Fields["pt_key"]
	acc.LastUp = time.Now().Unix()
	saveState()
	stMu.Unlock()
	notify("✅ 京东 CK 已更新", fmt.Sprintf("账号：%s\n面板：%s\n参数：JD_COOKIE 全参数\n去重：同账号只保留一条\n时间：%s", maskPin(pin), cfg.Panel, now))
}

func uploadUnionID(pin, unionID string) error {
	if cfg.PanelURL == "" || cfg.AppKey == "" {
		return fmt.Errorf("panel not configured")
	}
	// Merge multi-account into one KDXG_UNIONID value: pt_pin=unionId&...
	stMu.Lock()
	pairs := map[string]string{}
	for p, u := range state.UnionDone {
		pairs[p] = u
	}
	pairs[pin] = unionID
	stMu.Unlock()
	parts := []string{}
	keys := []string{}
	for p := range pairs {
		keys = append(keys, p)
	}
	sort.Strings(keys)
	for _, p := range keys {
		parts = append(parts, p+"="+pairs[p])
	}
	return panelUpsert("KDXG_UNIONID", strings.Join(parts, "&"), "KDXG_UNIONID")
}

// Panel API (Qinglong-style Open API; Daidai uses same envs shape).
// NOTE: not yet verified against a real Daidai/Qinglong panel.
type panelEnv struct {
	ID      interface{} `json:"id"`
	Name    string      `json:"name"`
	Value   string      `json:"value"`
	Remarks string      `json:"remarks"`
	Status  int         `json:"status"`
}

func panelToken() (string, error) {
	u := fmt.Sprintf("%s/open/auth/token?client_id=%s&client_secret=%s",
		cfg.PanelURL, url.QueryEscape(cfg.AppKey), url.QueryEscape(cfg.AppSecret))
	resp, err := http.Get(u)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	var r struct {
		Code int `json:"code"`
		Data struct {
			Token string `json:"token"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&r); err != nil {
		return "", err
	}
	if r.Data.Token == "" {
		return "", fmt.Errorf("panel auth failed code=%d", r.Code)
	}
	return r.Data.Token, nil
}

func panelReq(method, path, token string, payload interface{}) ([]byte, error) {
	var rd io.Reader
	if payload != nil {
		b, _ := json.Marshal(payload)
		rd = bytes.NewReader(b)
	}
	req, err := http.NewRequest(method, cfg.PanelURL+path, rd)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")
	resp, err := (&http.Client{Timeout: 15 * time.Second}).Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(resp.Body)
	if resp.StatusCode >= 300 {
		return b, fmt.Errorf("panel %s %s -> %d", method, path, resp.StatusCode)
	}
	return b, nil
}

// panelUpsert: same-account dedupe (remarks=pin), update in place,
// delete duplicates, re-enable.
func panelUpsert(name, value, remarks string) error {
	token, err := panelToken()
	if err != nil {
		return err
	}
	b, err := panelReq("GET", "/open/envs?searchValue="+url.QueryEscape(name), token, nil)
	if err != nil {
		return err
	}
	var r struct {
		Data []panelEnv `json:"data"`
	}
	json.Unmarshal(b, &r)
	var mine []panelEnv
	for _, e := range r.Data {
		if e.Name == name && e.Remarks == remarks {
			mine = append(mine, e)
		}
	}
	if len(mine) == 0 {
		_, err = panelReq("POST", "/open/envs", token,
			[]map[string]string{{"name": name, "value": value, "remarks": remarks}})
		return err
	}
	keep := mine[0]
	if _, err := panelReq("PUT", "/open/envs", token,
		map[string]interface{}{"id": keep.ID, "name": name, "value": value, "remarks": remarks}); err != nil {
		return err
	}
	// Delete duplicates.
	if len(mine) > 1 {
		ids := []interface{}{}
		for _, e := range mine[1:] {
			ids = append(ids, e.ID)
		}
		panelReq("DELETE", "/open/envs", token, ids)
	}
	// Re-enable.
	panelReq("PUT", "/open/envs/enable", token, []interface{}{keep.ID})
	return nil
}

// ---------- Notify ----------

var (
	notifyMu   sync.Mutex
	lastNotify = map[string]time.Time{}
)

func notifyThrottled(pin, title, _ string) {
	notifyMu.Lock()
	if time.Since(lastNotify[pin]) < 10*time.Minute {
		notifyMu.Unlock()
		return
	}
	lastNotify[pin] = time.Now()
	notifyMu.Unlock()
	notify(title, fmt.Sprintf("账号：%s\n面板：%s\n时间：%s", maskPin(pin), cfg.Panel, time.Now().Format("2006-01-02 15:04:05")))
}

func notify(title, text string) {
	msg := title + "\n" + text
	client := &http.Client{Timeout: 10 * time.Second}
	if cfg.TGToken != "" && cfg.TGChat != "" {
		form := url.Values{"chat_id": {cfg.TGChat}, "text": {msg}}
		client.PostForm("https://api.telegram.org/bot"+cfg.TGToken+"/sendMessage", form)
	}
	if cfg.PushToken != "" {
		payload := map[string]string{"token": cfg.PushToken, "title": title, "content": text}
		if cfg.PushChan != "" {
			payload["channel"] = cfg.PushChan
		}
		b, _ := json.Marshal(payload)
		client.Post("https://www.pushplus.plus/send", "application/json", bytes.NewReader(b))
	}
	if cfg.WebhookURL != "" {
		b, _ := json.Marshal(map[string]string{"title": title, "text": text})
		client.Post(cfg.WebhookURL, "application/json", bytes.NewReader(b))
	}
	log.Printf("notify: %s", title)
}
