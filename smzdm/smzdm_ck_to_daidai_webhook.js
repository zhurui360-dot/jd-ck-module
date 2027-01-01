// 什么值得买 APP CK 抓取并上传呆呆面板
// 抓 user-api.smzdm.com 请求的全部 Cookie，写入面板 SMZDM_COOKIE，Webhook 通知。
// 适用于 FlClash / Surge / Shadowrocket / Loon / Quantumult X 请求拦截脚本。

let PANEL_URL = "https://你的面板域名或IP:5700";
let APP_KEY = "在这里填 app_key";
let APP_SECRET = "在这里填 app_secret";
let WEBHOOK_URL = "";

if (typeof $argument !== "undefined" && $argument) {
  const argStr = typeof $argument === "string" ? $argument : JSON.stringify($argument);
  const pick = (name) => {
    const m = argStr.match(new RegExp(name + "=([^&\"']+)"));
    if (!m) return "";
    try { return decodeURIComponent(m[1]).trim(); } catch (e) { return m[1].trim(); }
  };
  if (pick("panel_url")) PANEL_URL = pick("panel_url");
  if (pick("app_key")) APP_KEY = pick("app_key");
  if (pick("app_secret")) APP_SECRET = pick("app_secret");
  if (pick("webhook_url")) WEBHOOK_URL = pick("webhook_url");
}

const STORE_KEY = "smzdm_ck_last_upload_v1";
const LOCK_KEY = "smzdm_ck_upload_lock";
const COOLDOWN_MS = 6 * 60 * 60 * 1000;
const PUSH_PENDING = [];
let PANEL_FAIL_NOTIFIED = false;

function storeRead(key) {
  if (typeof $prefs !== "undefined") return $prefs.valueForKey(key);
  if (typeof $persistentStore !== "undefined") return $persistentStore.read(key);
  return null;
}
function storeWrite(key, value) {
  if (typeof $prefs !== "undefined") return $prefs.setValueForKey(value, key);
  if (typeof $persistentStore !== "undefined") return $persistentStore.write(value, key);
  return false;
}
function nowText() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
}
function localNotify(title, body) {
  console.log("[什么值得买] " + title + " " + body);
  if (typeof $notification !== "undefined" && $notification.post) $notification.post(title, "", body);
  else if (typeof $notify !== "undefined") $notify(title, "", body);
}
function notify(title, body) {
  if (WEBHOOK_URL) {
    PUSH_PENDING.push(httpReq("POST", WEBHOOK_URL, { "Content-Type": "application/json" },
      JSON.stringify({ title: title, content: body, text: title + "\n" + body }))
      .then((resp) => {
        if (resp.status < 200 || resp.status >= 300) localNotify("Webhook 推送失败", "HTTP " + resp.status);
      }).catch((e) => localNotify("Webhook 推送失败", String(e && e.message ? e.message : e))));
  }
  localNotify(title, body);
}

function panelRetry(url, attemptFn) {
  if (!url || url.indexOf("/api/v1/") < 0) return attemptFn();
  let tries = 0;
  const firstFail = (reason) => {
    if (PANEL_FAIL_NOTIFIED) return;
    PANEL_FAIL_NOTIFIED = true;
    notify("❌ 什么值得买 CK 上传失败", "⚠️ 原因：" + reason + "\n💡 说明：后台每 5 秒重试一次，最多 20 次\n🕐 时间：" + nowText());
  };
  const run = () => attemptFn().then((r) => {
    if (r && r.status >= 500 && tries < 20) { firstFail("面板返回 " + r.status); tries++; return new Promise((res) => setTimeout(res, 5000)).then(run); }
    return r;
  }, (e) => {
    if (tries < 20) { firstFail(String(e && e.message ? e.message : e)); tries++; return new Promise((res) => setTimeout(res, 5000)).then(run); }
    throw e;
  });
  return run();
}

function httpReq(method, url, headers, body) {
  return panelRetry(url, () => new Promise((resolve, reject) => {
    if (typeof $task !== "undefined") {
      $task.fetch({ url, method, headers, body }).then(
        (resp) => resolve({ status: resp.statusCode, body: resp.body }),
        (err) => reject(err));
    } else if (typeof $httpClient !== "undefined") {
      const fn = $httpClient[method.toLowerCase()];
      if (!fn) { reject(new Error("不支持的方法 " + method)); return; }
      fn.call($httpClient, { url, headers, body }, (err, resp, data) => {
        if (err) reject(err); else resolve({ status: resp.status, body: data });
      });
    } else reject(new Error("不支持的运行环境"));
  }));
}

function headerGet(headers, name) {
  const lower = name.toLowerCase();
  for (const k in headers) if (k.toLowerCase() === lower) return headers[k];
  return "";
}
function cookieField(cookie, name) {
  const m = String(cookie || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;\\s]+)"));
  return m ? m[1] : "";
}

async function main() {
  const headers = $request.headers || {};
  const cookie = String(headerGet(headers, "Cookie") || "").trim();
  const sess = cookieField(cookie, "sess");
  if (!cookie || !sess) return;
  const hasDevice = !!(cookieField(cookie, "device_rid") || cookieField(cookie, "device_id") || cookieField(cookie, "pr_device_id"));

  if (PANEL_URL.includes("你的面板") || APP_KEY.includes("在这里填")) {
    const nowCfg = Date.now();
    if (nowCfg - Number(storeRead("smzdm_ck_last_cfg_notify") || 0) > 10 * 60 * 1000) {
      storeWrite("smzdm_ck_last_cfg_notify", String(nowCfg));
      notify("⚙️ 什么值得买 CK 未配置", "请先在模块设置里填面板地址 panel_url、应用编号 app_key、应用密钥 app_secret");
    }
    return;
  }

  const now = Date.now();
  try {
    const last = JSON.parse(storeRead(STORE_KEY) || "{}");
    if (last.sess === sess && now - (last.time || 0) < COOLDOWN_MS) {
      if (now - (last.notifyTime || 0) > 10 * 60 * 1000) {
        storeWrite(STORE_KEY, JSON.stringify({ sess: sess, time: last.time, notifyTime: now }));
        notify("♻️ 什么值得买 CK 未变化", "💡 说明：sess 与上次相同，未重复上传\n🕐 时间：" + nowText());
      }
      return;
    }
  } catch (e) {}

  if (now - Number(storeRead(LOCK_KEY) || 0) < 20 * 1000) return;
  storeWrite(LOCK_KEY, String(now));

  const base = PANEL_URL.replace(/\/$/, "");
  const tokenResp = await httpReq("POST", base + "/api/v1/open-api/token",
    { "Content-Type": "application/json" },
    JSON.stringify({ app_key: APP_KEY, app_secret: APP_SECRET }));
  const accessToken = JSON.parse(tokenResp.body).data.access_token;
  if (!accessToken) throw new Error("获取面板 token 失败");
  const auth = { "Content-Type": "application/json", Authorization: "Bearer " + accessToken };
  const remarks = "什么值得买APP";

  let handled = false;
  try {
    const listResp = await httpReq("GET", base + "/api/v1/envs?all=true&name=SMZDM_COOKIE", auth, "");
    if (listResp.status >= 200 && listResp.status < 300) {
      const parsed = JSON.parse(listResp.body);
      const rows = (Array.isArray(parsed) ? parsed
        : (parsed.data && (parsed.data.list || parsed.data.items || parsed.data)) || [])
        .filter((e) => e.name === "SMZDM_COOKIE");
      if (rows.length) {
        const putResp = await httpReq("PUT", base + "/api/v1/envs/" + rows[0].id, auth,
          JSON.stringify({ name: "SMZDM_COOKIE", value: cookie, remarks: remarks, enabled: true }));
        if (putResp.status >= 200 && putResp.status < 300) {
          handled = true;
          for (const dup of rows.slice(1)) {
            try { await httpReq("DELETE", base + "/api/v1/envs/" + dup.id, auth, ""); } catch (e) {}
          }
        }
      }
    }
  } catch (e) {}

  if (!handled) {
    const upResp = await httpReq("POST", base + "/api/v1/envs/import", auth,
      JSON.stringify({ mode: "merge", envs: [{ name: "SMZDM_COOKIE", value: cookie, remarks: remarks, enabled: true }] }));
    if (upResp.status < 200 || upResp.status >= 300) throw new Error("面板返回状态码 " + upResp.status);
  }

  storeWrite(STORE_KEY, JSON.stringify({ sess: sess, time: now, notifyTime: now }));
  notify("✅ 什么值得买 CK 已更新", "📦 面板：呆呆 · SMZDM_COOKIE" +
    (hasDevice ? "\n🧩 参数：sess + 设备标识齐全" : "\n🧩 参数：已抓到 sess，未见设备标识") +
    (handled ? "\n🔁 去重：已清理，只保留一条" : "") +
    "\n🕐 时间：" + nowText());
}

main()
  .catch((e) => {
    notify("❌ 什么值得买 CK 上传失败", "⚠️ 原因：" + String(e && e.message ? e.message : e) + "\n🕐 时间：" + nowText());
  })
  .finally(async () => {
    try { storeWrite(LOCK_KEY, "0"); } catch (e) {}
    try { await Promise.all(PUSH_PENDING); } catch (e) {}
    $done({});
  });
