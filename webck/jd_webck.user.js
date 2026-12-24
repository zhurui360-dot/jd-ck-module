// ==UserScript==
// @name         京东网页 CK 同步
// @namespace    jd-ck-module
// @version      1.3.3
// @description  读取 www.jd.com 登录 Cookie（含 thor），同步到呆呆/青龙面板 WEBJD_COOKIE
// @match        https://www.jd.com/*
// @match        https://home.jd.com/*
// @match        https://passport.jd.com/*
// @match        https://my.jd.com/*
// @grant        GM_cookie
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @connect      *
// @updateURL    https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/webck/jd_webck.user.js
// @downloadURL  https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/webck/jd_webck.user.js
// ==/UserScript==

(function () {
  "use strict";
  const btn = document.createElement("button");
  btn.textContent = "同步网页CK";
  btn.style.cssText = "position:fixed;right:12px;bottom:80px;z-index:99999;padding:10px 14px;border-radius:20px;border:0;background:#e1251b;color:#fff;font-size:14px";
  document.body.appendChild(btn);

  function cfg(key, label) {
    let v = GM_getValue(key, "");
    if (!v) { v = prompt(label) || ""; if (v) GM_setValue(key, v.trim()); }
    return v.trim();
  }
  function req(method, url, headers, data) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({ method, url, headers, data,
        onload: (r) => resolve(r), onerror: reject });
    });
  }

  function mergeValue(existing, cookie, pin) {
    const parts = (existing || "").split(/&|\n/).map((x) => x.trim()).filter(Boolean)
      .filter((x) => {
        const m = x.match(/(?:^|;\s*)(?:pin|_pst)=([^;\s]+)/);
        return !m || decodeURIComponent(m[1]) !== pin;
      });
    parts.push(cookie);
    return parts.join("&");
  }

  async function pushNotify(title, content, pin) {
    const now = Date.now();
    if (now - Number(GM_getValue("last_notify_" + pin, 0)) < 10 * 60 * 1000) return;
    GM_setValue("last_notify_" + pin, now);
    const tgToken = GM_getValue("tg_token", "");
    const tgChat = GM_getValue("tg_chat", "");
    const webhook = GM_getValue("webhook_url", "");
    try {
      if (tgToken && tgChat) {
        await req("POST", "https://api.telegram.org/bot" + tgToken + "/sendMessage",
          { "Content-Type": "application/json" },
          JSON.stringify({ chat_id: tgChat, text: title + "\n" + content }));
      }
      if (webhook) {
        await req("POST", webhook, { "Content-Type": "application/json" },
          JSON.stringify({ title: title, content: content, text: title + "\n" + content }));
      }
    } catch (e) {}
  }
  function setupNotify() {
    if (GM_getValue("notify_setup", "")) return;
    GM_setValue("notify_setup", "1");
    const tgToken = prompt("TG Bot Token（不用填空）") || "";
    if (tgToken.trim()) {
      GM_setValue("tg_token", tgToken.trim());
      GM_setValue("tg_chat", (prompt("TG Chat ID") || "").trim());
    }
    const webhook = prompt("Webhook 地址（不用填空）") || "";
    if (webhook.trim()) GM_setValue("webhook_url", webhook.trim());
  }
  async function sync(auto) {
    btn.textContent = "同步中...";
    GM_cookie.list({ url: "https://www.jd.com/" }, (baseCookies, baseError) => {
    GM_cookie.list({ name: "thor" }, async (thorCookies, error) => {
      const cookies = (baseCookies || []).concat(thorCookies || []);
      error = error || baseError;
      btn.textContent = "同步网页CK";
      if (error) { alert("读 Cookie 失败：" + error); return; }
      const map = {};
      (cookies || []).forEach((c) => { map[c.name] = c.value; });
      if (!map.thor) { if (!auto) alert("没找到 thor，请先登录京东网页版"); return; }
      const pin = decodeURIComponent(map.pin || map._pst || "");
      if (!pin) { if (!auto) alert("没找到 pin/_pst"); return; }
      const cookie = (cookies || []).map((c) => c.name + "=" + c.value).join("; ");
      if (auto && GM_getValue("last_hash_" + pin, "") === cookie.length + ":" + cookie.slice(0, 64)) { btn.textContent = "同步网页CK"; return; }
      if (auto && !GM_getValue("panel_url", "")) { btn.textContent = "同步网页CK"; return; }
      if (!auto) setupNotify();
      const panel = cfg("panel_type", "面板类型 daidai 或 qinglong");
      const base = cfg("panel_url", "面板地址 https://xxx").replace(/\/$/, "");
      try {
        if (panel === "qinglong") {
          const id = cfg("app_key", "青龙 client_id");
          const secret = cfg("app_secret", "青龙 client_secret");
          const t = JSON.parse((await req("GET", base + "/open/auth/token?client_id=" + encodeURIComponent(id) + "&client_secret=" + encodeURIComponent(secret), {})).responseText);
          const token = t.data.token;
          const auth = { "Content-Type": "application/json", Authorization: "Bearer " + token };
          const list = (JSON.parse((await req("GET", base + "/open/envs?searchValue=WEBJD_COOKIE", auth)).responseText).data || [])
            .filter((e) => e.name === "WEBJD_COOKIE");
          const merged = mergeValue(list.map((e) => e.value).join("&"), cookie, pin);
          if (list.length) {
            await req("PUT", base + "/open/envs", auth, JSON.stringify({ id: list[0].id, name: "WEBJD_COOKIE", value: merged, remarks: "多账号" }));
            await req("PUT", base + "/open/envs/enable", auth, JSON.stringify([list[0].id]));
            if (list.length > 1) await req("DELETE", base + "/open/envs", auth, JSON.stringify(list.slice(1).map((e) => e.id)));
          } else {
            await req("POST", base + "/open/envs", auth, JSON.stringify([{ name: "WEBJD_COOKIE", value: merged, remarks: "多账号" }]));
          }
        } else {
          const key = cfg("app_key", "呆呆 app_key");
          const secret = cfg("app_secret", "呆呆 app_secret");
          const t = JSON.parse((await req("POST", base + "/api/v1/open-api/token",
            { "Content-Type": "application/json" },
            JSON.stringify({ app_key: key, app_secret: secret }))).responseText);
          const token = t.data.access_token;
          const auth = { "Content-Type": "application/json", Authorization: "Bearer " + token };
          let rows = [];
          try {
            const envs = JSON.parse((await req("GET", base + "/api/v1/envs?search=WEBJD_COOKIE", auth)).responseText);
            const data = (envs.data && (envs.data.list || envs.data)) || [];
            rows = (Array.isArray(data) ? data : []).filter((e) => e.name === "WEBJD_COOKIE");
          } catch (e) {}
          const merged = mergeValue(rows.map((e) => e.value).join("&"), cookie, pin);
          if (rows.length && rows[0].id) {
            await req("PUT", base + "/api/v1/envs/" + rows[0].id, auth,
              JSON.stringify({ name: "WEBJD_COOKIE", value: merged, remarks: "多账号", enabled: true }));
            for (const extra of rows.slice(1)) {
              if (extra.id) await req("DELETE", base + "/api/v1/envs/" + extra.id, auth);
            }
          } else {
            await req("POST", base + "/api/v1/envs/import", auth,
              JSON.stringify({ mode: "merge", envs: [{ name: "WEBJD_COOKIE", value: merged, remarks: "多账号", enabled: true }] }));
          }
        }
        GM_setValue("last_hash_" + pin, cookie.length + ":" + cookie.slice(0, 64));
        btn.textContent = "✅ 已同步";
        await pushNotify("🌐 京东网页 CK 已同步", "👤 账号：" + pin + "\n🌐 来源：京东网页版 www.jd.com（非 App 全参数）\n📦 面板：" + panel + " · WEBJD_COOKIE\n🧩 参数：含 thor", pin);
        if (!auto) alert("✅ 网页 CK 已同步：" + pin);
      } catch (e) {
        alert("❌ 同步失败：" + e);
      }
      });
    });
  }
  btn.onclick = () => sync(false);
  const setBtn = document.createElement("button");
  setBtn.textContent = "设置通知";
  setBtn.style.cssText = "position:fixed;right:12px;bottom:130px;z-index:99999;padding:8px 12px;border-radius:20px;border:0;background:#333;color:#fff;font-size:13px";
  document.body.appendChild(setBtn);
  setBtn.onclick = () => {
    GM_setValue("notify_setup", "");
    GM_setValue("tg_token", ""); GM_setValue("tg_chat", ""); GM_setValue("webhook_url", "");
    setupNotify();
    alert("通知设置已保存");
  };
  setTimeout(() => sync(true), 1500);
})();
