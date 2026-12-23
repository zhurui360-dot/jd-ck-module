#!/usr/bin/env python3
# cron: 0 9 * * *
# name: WSKEY转换
# WSKEY -> JD_COOKIE 转换（网页 CK，只有 pt_key/pt_pin）
# 环境变量：
#   JD_WSCK        pin=账号;wskey=xxx; 多账号用 & 或换行分隔（必填）
#   WSKEY_SIGN_URL 京东签名服务地址，GET 返回含 sign/st/uuid 等参数的 JSON（必填）
#   PANEL_TYPE     daidai 或 qinglong，不填则只打印结果不写面板
#   PANEL_URL / APP_KEY / APP_SECRET   呆呆 Open API（envs 权限）
#   QL_URL / QL_CLIENT_ID / QL_CLIENT_SECRET  青龙 Open API（envs 权限）
import os, re, json, time, urllib.request, urllib.parse

def req(method, url, headers=None, body=None):
    r = urllib.request.Request(url, method=method, headers=headers or {},
        data=body.encode() if isinstance(body, str) else body)
    with urllib.request.urlopen(r, timeout=20) as resp:
        return resp.status, resp.read().decode(errors="ignore"), resp.headers

def parse_wsck(text):
    out = []
    for part in re.split(r"[&\n]", text or ""):
        pin = re.search(r"pin=([^;\s]+)", part)
        ws = re.search(r"wskey=([^;\s]+)", part)
        if pin and ws:
            out.append((urllib.parse.unquote(pin.group(1)), ws.group(1)))
    return out

def convert(pin, wskey, sign_url):
    _, sign_body, _ = req("GET", sign_url)
    sign = json.loads(sign_body)
    params = {
        "functionId": "genToken",
        "client": sign.get("client", "android"),
        "clientVersion": sign.get("clientVersion", "12.0.0"),
        "uuid": sign.get("uuid", ""),
        "st": sign.get("st", ""),
        "sign": sign.get("sign", ""),
        "sv": sign.get("sv", ""),
        "body": json.dumps({"action": "to", "to": "https://plogin.m.jd.com/cgi-bin/m/thirdapp_auth_page?token=AAEAIEijIw6wxF2s3bNKF0bmGsI8xfw6hkQT6Ui2QVP7z1Xg"}),
    }
    url = "https://api.m.jd.com/client.action?" + urllib.parse.urlencode(params)
    _, body, _ = req("POST", url,
        {"Cookie": f"pin={pin};wskey={wskey};", "Content-Type": "application/x-www-form-urlencoded",
         "User-Agent": "jdapp;android;12.0.0;;;appBuild/100000;"},
        urllib.parse.urlencode({"body": params["body"]}))
    data = json.loads(body)
    token = (data.get("tokenKey") or (data.get("data") or {}).get("tokenKey") or "")
    if not token:
        raise RuntimeError(f"genToken 未返回 tokenKey: {body[:200]}")
    # 用 tokenKey 换 pt_key
    auth_url = "https://plogin.m.jd.com/cgi-bin/m/thirdapp_auth_page?token=" + token + "&client_type=android&appid=879&appup_type=1"
    try:
        _, _, headers = req("GET", auth_url, {"User-Agent": "jdapp;android;12.0.0;"})
        cookies = headers.get_all("Set-Cookie") or []
    except urllib.error.HTTPError as e:
        cookies = e.headers.get_all("Set-Cookie") or []
    pt_key = ""
    for c in cookies:
        m = re.search(r"pt_key=([^;]+)", c)
        if m:
            pt_key = m.group(1)
    if not pt_key:
        raise RuntimeError("未拿到 pt_key，wskey 可能已失效")
    return f"pt_key={pt_key};pt_pin={pin};"

def write_panel(pin, cookie):
    ptype = os.getenv("PANEL_TYPE", "")
    if ptype == "daidai":
        base = os.environ["PANEL_URL"].rstrip("/")
        _, body, _ = req("POST", base + "/api/v1/open-api/token",
            {"Content-Type": "application/json"},
            json.dumps({"app_key": os.environ["APP_KEY"], "app_secret": os.environ["APP_SECRET"]}))
        token = json.loads(body)["data"]["access_token"]
        req("POST", base + "/api/v1/envs/import",
            {"Content-Type": "application/json", "Authorization": "Bearer " + token},
            json.dumps({"mode": "merge", "envs": [{"name": "JD_COOKIE", "value": cookie, "remarks": pin, "enabled": True}]}))
    elif ptype == "qinglong":
        base = os.getenv("QL_URL", "http://127.0.0.1:5700").rstrip("/")
        q = urllib.parse.urlencode({"client_id": os.environ["QL_CLIENT_ID"], "client_secret": os.environ["QL_CLIENT_SECRET"]})
        _, body, _ = req("GET", base + "/open/auth/token?" + q)
        token = json.loads(body)["data"]["token"]
        auth = {"Content-Type": "application/json", "Authorization": "Bearer " + token}
        _, body, _ = req("GET", base + "/open/envs?searchValue=JD_COOKIE", auth)
        mine = [e for e in json.loads(body).get("data", []) if e.get("name") == "JD_COOKIE" and e.get("remarks") == pin]
        if mine:
            req("PUT", base + "/open/envs", auth, json.dumps({"id": mine[0]["id"], "name": "JD_COOKIE", "value": cookie, "remarks": pin}))
            req("PUT", base + "/open/envs/enable", auth, json.dumps([mine[0]["id"]]))
        else:
            req("POST", base + "/open/envs", auth, json.dumps([{"name": "JD_COOKIE", "value": cookie, "remarks": pin}]))

def main():
    sign_url = os.getenv("WSKEY_SIGN_URL", "")
    if not sign_url:
        print("未设置 WSKEY_SIGN_URL（京东签名服务地址），无法转换。")
        return
    accounts = parse_wsck(os.getenv("JD_WSCK", ""))
    if not accounts:
        print("JD_WSCK 为空或格式不对，应为 pin=账号;wskey=xxx;")
        return
    for pin, wskey in accounts:
        try:
            cookie = convert(pin, wskey, sign_url)
            write_panel(pin, cookie)
            print(f"✅ {pin} 转换成功，已写入 JD_COOKIE")
        except Exception as e:
            print(f"❌ {pin} 转换失败：{e}")
        time.sleep(10)

if __name__ == "__main__":
    main()
