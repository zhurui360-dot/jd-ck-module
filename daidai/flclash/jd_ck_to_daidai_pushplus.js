// 京东全参数抓取并上传呆呆面板（适配 JDOOOK 脚本库）
// 适用于 FlClash / Surge / Shadowrocket / Loon / Quantumult X 的 http-request 脚本
// JDOOOK 需要的不只是 pt_key/pt_pin，还要 UA、uuid、eid_token 等设备指纹，
// 本脚本从 api.m.jd.com 原生请求里把这些字段一起提取，拼成 JDOOOK 认的格式
// 写入面板 JD_COOKIE 环境变量。
// 只改下面 3 个配置项，填好密钥后不要分享此文件。

let PANEL_URL = "https://你的面板域名或IP:5700";
let APP_KEY = "在这里填 app_key";
let APP_SECRET = "在这里填 app_secret";
let PUSHPLUS_TOKEN = "";
let PUSHPLUS_CHANNEL = "qq";

// 也可以在 FlClash 模块参数里配置（推荐，换脚本不用重填）：
// panel_url=https://你的面板&app_key=xxx&app_secret=xxx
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
  if (pick("pushplus_token")) PUSHPLUS_TOKEN = pick("pushplus_token");
  if (pick("pushplus_channel")) PUSHPLUS_CHANNEL = pick("pushplus_channel");
}

// v3：换上带面板侧去重的版本后，旧的去重记录不能挡住第一次清理，
// 所以换一个记录键，第一次抓取必定真正上传并清理面板里的重复条目。

// Quantumult X: 配置可写在 BoxJS / $prefs 里，键名 jd_panel_url / jd_ql_url / jd_app_key / jd_app_secret / jd_client_id / jd_client_secret / jd_tg_token / jd_tg_chat / jd_pushplus_token / jd_pushplus_channel
if (typeof $prefs !== "undefined") {
  const pv = (k) => { try { return ($prefs.valueForKey(k) || "").trim(); } catch (e) { return ""; } };
  if (pv("jd_panel_url")) PANEL_URL = pv("jd_panel_url");
  if (pv("jd_ql_url")) PANEL_URL = pv("jd_ql_url");
  if (pv("jd_app_key")) APP_KEY = pv("jd_app_key");
  if (pv("jd_client_id")) APP_KEY = pv("jd_client_id");
  if (pv("jd_app_secret")) APP_SECRET = pv("jd_app_secret");
  if (pv("jd_client_secret")) APP_SECRET = pv("jd_client_secret");
  if (typeof TG_TOKEN !== "undefined" && pv("jd_tg_token")) TG_TOKEN = pv("jd_tg_token");
  if (typeof TG_CHAT !== "undefined" && pv("jd_tg_chat")) TG_CHAT = pv("jd_tg_chat");
  if (typeof PUSHPLUS_TOKEN !== "undefined" && pv("jd_pushplus_token")) PUSHPLUS_TOKEN = pv("jd_pushplus_token");
  if (typeof PUSHPLUS_CHANNEL !== "undefined" && pv("jd_pushplus_channel")) PUSHPLUS_CHANNEL = pv("jd_pushplus_channel");
}

// Quantumult X：脚本 URL 后面 #key=value 传参，免 BoxJS
if (typeof $environment !== "undefined" && $environment && $environment.variables) {
  const ev = $environment.variables;
  const gv = (...ks) => { for (const k of ks) { if (ev[k]) return String(ev[k]).trim(); } return ""; };
  if (gv("panel_url","jd_panel_url","ql_url","jd_ql_url")) PANEL_URL = gv("panel_url","jd_panel_url","ql_url","jd_ql_url");
  if (gv("app_key","jd_app_key","client_id","jd_client_id")) APP_KEY = gv("app_key","jd_app_key","client_id","jd_client_id");
  if (gv("app_secret","jd_app_secret","client_secret","jd_client_secret")) APP_SECRET = gv("app_secret","jd_app_secret","client_secret","jd_client_secret");
  if (typeof TG_TOKEN !== "undefined" && gv("tg_token","jd_tg_token")) TG_TOKEN = gv("tg_token","jd_tg_token");
  if (typeof TG_CHAT !== "undefined" && gv("tg_chat","jd_tg_chat")) TG_CHAT = gv("tg_chat","jd_tg_chat");
  if (typeof PUSHPLUS_TOKEN !== "undefined" && gv("pushplus_token","jd_pushplus_token")) PUSHPLUS_TOKEN = gv("pushplus_token","jd_pushplus_token");
  if (typeof PUSHPLUS_CHANNEL !== "undefined" && gv("pushplus_channel","jd_pushplus_channel")) PUSHPLUS_CHANNEL = gv("pushplus_channel","jd_pushplus_channel");
  if (typeof WEBHOOK_URL !== "undefined" && gv("webhook_url","jd_webhook_url")) WEBHOOK_URL = gv("webhook_url","jd_webhook_url");
}

// 小火箭更新模块会覆盖 argument 里的面板信息：把填好的配置备份到持久存储，
// 更新后 argument 变回占位符时自动恢复，不用重填
try {
  if (typeof $persistentStore !== "undefined") {
    const cfgValid = PANEL_URL && !PANEL_URL.includes("你的面板") && APP_KEY && APP_KEY !== "xxx" && !APP_KEY.includes("在这里填") && APP_SECRET && APP_SECRET !== "xxx" && !APP_SECRET.includes("在这里填");
    if (cfgValid) {
      $persistentStore.write(JSON.stringify({
        panel_url: PANEL_URL, app_key: APP_KEY, app_secret: APP_SECRET,
        tg_token: typeof TG_TOKEN !== "undefined" ? TG_TOKEN : "",
        tg_chat: typeof TG_CHAT !== "undefined" ? TG_CHAT : "",
        pushplus_token: typeof PUSHPLUS_TOKEN !== "undefined" ? PUSHPLUS_TOKEN : "",
        pushplus_channel: typeof PUSHPLUS_CHANNEL !== "undefined" ? PUSHPLUS_CHANNEL : "",
        webhook_url: typeof WEBHOOK_URL !== "undefined" ? WEBHOOK_URL : "",
      }), "jd_config_backup");
    } else {
      const saved = JSON.parse($persistentStore.read("jd_config_backup") || "{}");
      if (saved.panel_url) PANEL_URL = saved.panel_url;
      if (saved.app_key) APP_KEY = saved.app_key;
      if (saved.app_secret) APP_SECRET = saved.app_secret;
      if (typeof TG_TOKEN !== "undefined" && saved.tg_token) TG_TOKEN = saved.tg_token;
      if (typeof TG_CHAT !== "undefined" && saved.tg_chat) TG_CHAT = saved.tg_chat;
      if (typeof PUSHPLUS_TOKEN !== "undefined" && saved.pushplus_token) PUSHPLUS_TOKEN = saved.pushplus_token;
      if (typeof PUSHPLUS_CHANNEL !== "undefined" && saved.pushplus_channel) PUSHPLUS_CHANNEL = saved.pushplus_channel;
      if (typeof WEBHOOK_URL !== "undefined" && saved.webhook_url) WEBHOOK_URL = saved.webhook_url;
    }
  }
} catch (e) {}

const STORE_KEY = "jd_full_last_upload_v3";
const COOLDOWN_MS = 6 * 60 * 60 * 1000;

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

const PUSH_PENDING = [];
// 只有 FlClash 需要 TG/PushPlus 推送通知；iOS 客户端（小火箭/Surge/Loon/QX）不推送，只保留本地通知
const IS_IOS_CLIENT = (typeof $task !== "undefined") ||
  (typeof $environment !== "undefined" && $environment && /iOS|macOS|tvOS/i.test($environment.system || ""));
let CURRENT_PIN = "";
function localNotify(title, body) {
  console.log("[JD] " + title + " " + body);
  if (typeof $notification !== "undefined" && $notification.post) {
    $notification.post(title, "", body);
  } else if (typeof $notify !== "undefined") {
    $notify(title, "", body);
  }
}

function nowText() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
}
function notify(title, body, push) {
  if (push !== false && PUSHPLUS_TOKEN) {
    const channel = (PUSHPLUS_CHANNEL || "qq").trim().toLowerCase();
    PUSH_PENDING.push(httpPost(
      "https://www.pushplus.plus/send",
      { "Content-Type": "application/json" },
      JSON.stringify({
        token: PUSHPLUS_TOKEN.trim(),
        title: title,
        content: body,
        template: "txt",
        channel: channel,
      })
    ).then((resp) => {
      // PushPlus 失败时也返回 HTTP 200，真正的成败在 body 的 code 里，
      // 不检查就会像之前一样收不到通知还不知道原因。
      let parsed = null;
      try { parsed = JSON.parse(resp.body); } catch (e) {}
      if (!parsed || parsed.code !== 200) {
        const detail = parsed
          ? "code=" + parsed.code + " " + (parsed.msg || "")
          : "HTTP " + resp.status + " " + String(resp.body || "").slice(0, 100);
        localNotify("PushPlus 推送失败", detail + "（渠道 " + channel + "）");
      } else {
        console.log("[JD] PushPlus 已受理，渠道 " + channel);
      }
    }).catch((e) => {
      localNotify("PushPlus 推送失败", String(e && e.message ? e.message : e));
    }));
  }
  localNotify(title, body);
}

function httpPost(url, headers, body) {
  return new Promise((resolve, reject) => {
    if (typeof $task !== "undefined") {
      $task.fetch({ url, method: "POST", headers, body }).then(
        (resp) => resolve({ status: resp.statusCode, body: resp.body }),
        (err) => reject(err)
      );
    } else if (typeof $httpClient !== "undefined") {
      $httpClient.post({ url, headers, body }, (err, resp, data) => {
        if (err) reject(err);
        else resolve({ status: resp.status, body: data });
      });
    } else {
      reject(new Error("不支持的运行环境"));
    }
  });
}



function httpReq(method, url, headers, body) {
  return new Promise((resolve, reject) => {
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
  });
}

function canonicalPin(pin) {
  let out = String(pin || "").trim().replace(/[,;]+$/, "");
  for (let i = 0; i < 3; i++) {
    try {
      const decoded = decodeURIComponent(out);
      if (decoded === out) break;
      out = decoded;
    } catch (e) { break; }
  }
  return out.trim();
}

function headerGet(headers, name) {
  const lower = name.toLowerCase();
  for (const k in headers) {
    if (k.toLowerCase() === lower) return headers[k];
  }
  return "";
}

function bodyField(body, name) {
  if (!body || typeof body !== "string") return "";
  // 表单格式 name=value& 或 JSON "name":"value"
  let m = body.match(new RegExp("(?:^|[&?])" + name + "=([^&]+)"));
  if (m) {
    try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
  }
  m = body.match(new RegExp('"' + name + '"\\s*:\\s*"([^"]+)"'));
  if (m) return m[1];
  return "";
}

// 设备信息必须是明文：密文（长串 base64/十六进制、无空格无字母组合）直接丢弃
function isPlainDevice(s) {
  if (!s || s.length > 40) return false;
  if (!/^[A-Za-z0-9][A-Za-z0-9 ._\-]*$/.test(s)) return false;
  if (/^[A-Fa-f0-9]{24,}$/.test(s)) return false;
  if (/^[A-Za-z0-9+/=]{24,}$/.test(s) && !s.includes(" ")) return false;
  return /[A-Za-z]/.test(s);
}

// uuid 规范化为 32 位十六进制：已是该格式则保留，
// 否则去掉分隔符后取十六进制字符，不足时用确定性哈希补齐（同账号每次结果一致）
function normalizeUuid(uuid, seed) {
  if (/^[0-9a-fA-F]{32,40}$/.test(uuid || "")) return uuid.toLowerCase();
  let hex = (uuid || "").replace(/[^0-9a-fA-F]/g, "").toLowerCase();
  if (hex.length >= 32) return hex.slice(0, 32);
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  const s = (seed || "") + "|" + (uuid || "");
  let out = hex;
  while (out.length < 32) {
    for (let i = 0; i < s.length; i++) {
      h1 = Math.imul(h1 ^ s.charCodeAt(i), 0x01000193) >>> 0;
      h2 = Math.imul(h2 + s.charCodeAt(i), 0x85ebca6b) >>> 0;
    }
    out += (h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0"));
  }
  return out.slice(0, 32);
}

function extractAll(headers, body, url) {
  let hay = (body || "") + "&" + (url || "");
  try { hay = decodeURIComponent(hay); } catch (e) {}
  const cookie = headerGet(headers, "Cookie");
  const mKey = cookie.match(/pt_key=([^;\s]+)/);
  const mPin = cookie.match(/pt_pin=([^;\s]+)/);
  if (!mKey || !mPin || mKey[1].length < 10 || mKey[1] === "app_open") return null;

  // UA 整段保留，ep 就在里面，不要裁剪（JDOOOK README 要求）
  const ua = headerGet(headers, "User-Agent");
  // 只认京东 App 的请求：微信小程序/H5 的 UA 是 Mozilla...MicroMessenger，
  // 它的 pt_key 不是 App 登录态，上传会覆盖面板里有效的 App CK
  if (!ua.startsWith("jdapp;")) return null;
  const fields = {
    pt_key: mKey[1].replace(/[,;]+$/, ""),
    pt_pin: mPin[1].replace(/[,;]+$/, ""),
    "User-Agent": ua,
    uuid: headerGet(headers, "uuid") || bodyField(body, "uuid"),
    "x-api-eid-token": headerGet(headers, "x-api-eid-token") || bodyField(body, "eid"),
    "wg-sdk-token": headerGet(headers, "wg-sdk-token"),
    d_brand: bodyField(body, "d_brand"),
    d_model: bodyField(body, "d_model"),
    osVersion: bodyField(body, "osVersion"),
    build: bodyField(body, "build"),
    clientVersion: bodyField(body, "clientVersion"),
    partner: bodyField(body, "partner"),
    area: bodyField(hay, "area"),
    lng: bodyField(hay, "lng") || bodyField(hay, "longitude"),
    lat: bodyField(hay, "lat") || bodyField(hay, "latitude"),
    unionId: bodyField(body, "unionId") || bodyField(hay, "unionId"),
  };
  // area/lng/lat 兜底：从请求体/URL 里按格式直接匹配
  if (!/^\d+_\d+_\d+_\d+$/.test(fields.area || "")) {
    const m = hay.match(/\b(\d{1,3}_\d+_\d+_\d+)\b/);
    fields.area = m ? m[1] : "";
  }
  if (!/^-?\d+\.\d+$/.test(fields.lng || "")) {
    const m = hay.match(/(?:lng|longitude)["'=:\s]+(-?\d+\.\d+)/i);
    fields.lng = m ? m[1] : "";
  }
  if (!/^-?\d+\.\d+$/.test(fields.lat || "")) {
    const m = hay.match(/(?:lat|latitude)["'=:\s]+(-?\d+\.\d+)/i);
    fields.lat = m ? m[1] : "";
  }
  // eid/wg token 兜底：从请求体/URL 里按格式直接匹配
  if (!/^jdd/.test(fields["x-api-eid-token"] || "")) {
    const m = hay.match(/\b(jdd\d{2}[A-Za-z0-9_\-]{90,390})\b/);
    if (m && !m[1].startsWith("jdd01")) fields["x-api-eid-token"] = m[1];
  }
  if (!/^jdd01/.test(fields["wg-sdk-token"] || "")) {
    const m = hay.match(/\b(jdd01[A-Za-z0-9_\-]{95,})\b/);
    if (m) fields["wg-sdk-token"] = m[1];
  }
  if (!fields.unionId) {
    const m = hay.match(/(?:^|[^A-Za-z])unionId\\?"?\s*[:=]\s*\\?"?([A-Za-z0-9_\-]{10,64})/);
    if (m) fields.unionId = m[1];
  }
  // area/lng/lat 还可能在 tttparams（带前缀的 base64 JSON）里
  if (!fields.area || !fields.lng || !fields.lat) {
    const tm = hay.match(/tttparams[="':\s]+([A-Za-z0-9+/=_\-]{20,})/);
    if (tm) {
      try {
        let b64 = tm[1].replace(/-/g, "+").replace(/_/g, "/");
        const jsonText = decodeURIComponent(escape(atob(b64)));
        const obj = JSON.parse(jsonText);
        if (!fields.area) fields.area = obj.gps_area || obj.un_area || obj.lbsArea || obj.area || "";
        if (!fields.lng && obj.lng) fields.lng = String(obj.lng);
        if (!fields.lat && obj.lat) fields.lat = String(obj.lat);
      } catch (e) {}
    }
  }
  // d_brand/d_model 只要明文，密文丢弃后尝试从 UA / partner 补
  if (!isPlainDevice(fields.d_brand)) fields.d_brand = "";
  if (!isPlainDevice(fields.d_model)) fields.d_model = "";
  if (!fields.d_model && ua) {
    const im = ua.match(/\b(iPhone\d+,\d+|iPad\d+,\d+)\b/);
    if (im) fields.d_model = im[1];
  }
  if (!fields.d_model && ua) {
    const seg = ua.split(";").map((s) => s.trim()).filter((s) =>
      isPlainDevice(s) && s.includes(" ") &&
      !/^(jdapp|android|iphone|ipad|M\/|appBuild)/i.test(s) && !/^[\d.]+$/.test(s));
    if (seg.length) fields.d_model = seg[seg.length - 1];
  }
  if (!fields.d_brand) {
    if (isPlainDevice(fields.partner)) fields.d_brand = fields.partner;
    else if (fields.d_model) fields.d_brand = fields.d_model.split(" ")[0];
  }

  // UA 里能补的字段
  if (!fields.build) {
    const m = ua.match(/appBuild\/(\d+)/);
    if (m) fields.build = m[1];
  }
  if (!fields.clientVersion) {
    const m = ua.match(/jdapp;[^;]*;([\d.]+);/);
    if (m) fields.clientVersion = m[1];
  }
  if (!fields.osVersion) {
    const m = ua.match(/Android[ /]([\d.]+)/);
    if (m) fields.osVersion = m[1];
  }
  return fields;
}


async function main() {
  const headers = $request.headers || {};
  const body = typeof $request.body === "string" ? $request.body : "";
  let f = extractAll(headers, body, $request.url || "");
  if (!f) {
    // 京东小哥小程序后端 qiwei-front.jdl.com 的 signIn/join 请求没 pt_pin，
    // 只抓 unionId 缓存，30 分钟内打开京东 App 时合并写 KDXG_UNIONID
    let hay = body + "&" + ($request.url || "");
    try { hay = decodeURIComponent(hay); } catch (e) {}
    const m = hay.match(/(?:^|[^A-Za-z])unionId\\?"?\s*[:=]\s*\\?"?([A-Za-z0-9_\-]{10,64})/);
    if (m) {
      let prev = {};
      try { prev = JSON.parse(storeRead("jd_pending_unionid") || "{}"); } catch (e) {}
      if (prev.value !== m[1]) {
        storeWrite("jd_pending_unionid", JSON.stringify({ value: m[1], time: Date.now() }));
        notify("📦 unionId 已抓到", "💡 说明：已缓存，请在 30 分钟内打开京东 App，自动写入 KDXG_UNIONID\n🕐 时间：" + nowText());
      }
    }
    return;
  }
  try {
    const pending = JSON.parse(storeRead("jd_pending_unionid") || "{}");
    if (!f.unionId && pending.value && Date.now() - (pending.time || 0) < 30 * 60 * 1000) f.unionId = pending.value;
    if (f.unionId) storeWrite("jd_pending_unionid", "{}");
  } catch (e) {}

  // 跨请求合并字段：单个请求常缺 eid/wg/area/lng/lat，
  // 用同账号之前抓到的字段补齐，拼成标准全参数串
  const pin = canonicalPin(f.pt_pin);
  CURRENT_PIN = pin;
  f.pt_pin = pin;
  const cacheKey = "jd_full_fields_" + pin;
  try {
    const cached = JSON.parse(storeRead(cacheKey) || "{}");
    for (const k in cached) {
      if (!f[k] && cached[k]) f[k] = cached[k];
    }
    // uuid 优先保留 32 位十六进制格式
    if (cached.uuid && /^[0-9a-fA-F]{32}$/.test(cached.uuid) &&
        !/^[0-9a-fA-F]{32}$/.test(f.uuid || "")) {
      f.uuid = cached.uuid;
    }
    storeWrite(cacheKey, JSON.stringify(f));
  } catch (e) {}

  if (PANEL_URL.includes("你的面板") || APP_KEY.includes("在这里填")) {
    const nowCfg = Date.now();
    if (nowCfg - Number(storeRead("jd_full_last_cfg_notify") || 0) > 10 * 60 * 1000) {
      storeWrite("jd_full_last_cfg_notify", String(nowCfg));
      notify("⚙️ 京东 CK 未配置", "请先在模块设置里填 panel_url / app_key / app_secret");
    }
    return;
  }

  f.uuid = normalizeUuid(f.uuid, f.pt_pin);

  // 拼成 JDOOOK 认的分号格式，只拼抓到的字段
  const order = ["pt_key", "pt_pin", "User-Agent", "uuid", "x-api-eid-token",
    "wg-sdk-token", "d_brand", "d_model", "osVersion", "build", "clientVersion",
    "area", "lng", "lat", "unionId"];
  const value = order.filter((k) => f[k]).map((k) => k + "=" + f[k]).join(";") + ";";

  const missing = [];
  if (!f["User-Agent"] || !f["User-Agent"].startsWith("jdapp;")) missing.push("UA");
  if (!f.uuid) missing.push("uuid");
  if (!f["x-api-eid-token"]) missing.push("eid_token");
  if (!f["wg-sdk-token"]) missing.push("wg-sdk-token");
  if (!f.d_brand) missing.push("d_brand明文");
  if (!f.d_model) missing.push("d_model明文");
  if (!f.osVersion) missing.push("osVersion");
  if (!f.area) missing.push("area");
  if (!f.lng || !f.lat) missing.push("lng/lat");

  const now = Date.now();
  const storeKey = STORE_KEY + "_" + pin;
  try {
    const last = JSON.parse(storeRead(storeKey) || "{}");
    // 同账号去重：pt_key 没变就不重复上传（UA 里的 ep 时间戳、经纬度
    // 每次都变，不能因此反复更新面板、生成多条 CK）
    const sameAccount = canonicalPin(last.pt_pin || "") === pin && last.pt_key === f.pt_key;
    const improved = ["d_model=", "d_brand=", "uuid=", "x-api-eid-token=", "wg-sdk-token="].some((k) => value.includes(k) && !(last.value || "").includes(k));
    if ((last.value === value || sameAccount) && !improved && !(f.unionId && !(last.value || "").includes("unionId=")) && now - (last.time || 0) < COOLDOWN_MS) {
      if (now - (last.notifyTime || 0) > 10 * 60 * 1000) {
        storeWrite(storeKey, JSON.stringify({ value: last.value || value, pt_pin: f.pt_pin, pt_key: f.pt_key, time: last.time, notifyTime: now }));
        notify("♻️ 京东 CK 未变化", "👤 账号：" + pin + "\n💡 说明：pt_key 与上次相同，未重复上传" + (missing.length ? "\n🧩 参数：缺 " + missing.join("/") : "") + "\n🕐 时间：" + nowText());
      }
      return;
    }
  } catch (e) {}

  // 并发锁：京东一次发很多请求，多个脚本实例同时上传正是重复 CK 的来源。
  // 第一个实例先占锁（同步写、还没发任何请求），20 秒内的其他实例直接跳过。
  const lockKey = "jd_full_upload_lock_" + pin;
  const lockAt = Number(storeRead(lockKey) || 0);
  if (now - lockAt < 20 * 1000) return;
  storeWrite(lockKey, String(now));

  const remarks = pin;
  const base = PANEL_URL.replace(/\/$/, "");
  const tokenResp = await httpPost(
    base + "/api/v1/open-api/token",
    { "Content-Type": "application/json" },
    JSON.stringify({ app_key: APP_KEY, app_secret: APP_SECRET })
  );
  const token = JSON.parse(tokenResp.body).data.access_token;
  if (!token) throw new Error("获取面板 token 失败");
  const auth = { "Content-Type": "application/json", Authorization: "Bearer " + token };

  // 面板侧去重：查同名同备注条目，保留一条按 id 更新并自动启用，其余删除。
  // 返回 true 表示已按 id 更新（不用再走 merge）；查不到条目或接口不通返回 false。
  async function panelCleanup() {
    const listResp = await httpReq("GET",
      base + "/api/v1/envs?all=true&name=JD_COOKIE", auth, "");
    if (listResp.status < 200 || listResp.status >= 300) return false;
    const parsed = JSON.parse(listResp.body);
    const rows = Array.isArray(parsed) ? parsed
      : (parsed.data && (parsed.data.list || parsed.data.items || parsed.data)) || [];
    const mine = (Array.isArray(rows) ? rows : []).filter((e) =>
      e.name === "JD_COOKIE" && canonicalPin(e.remarks || "") === pin);
    if (!mine.length) return false;
    const keep = mine[0];
    const putResp = await httpReq("PUT", base + "/api/v1/envs/" + keep.id, auth,
      JSON.stringify({ name: "JD_COOKIE", value: value, remarks: remarks, enabled: true }));
    if (putResp.status < 200 || putResp.status >= 300) return false;
    for (const dup of mine.slice(1)) {
      try { await httpReq("DELETE", base + "/api/v1/envs/" + dup.id, auth, ""); } catch (e) {}
    }
    return true;
  }

  let handled = false;
  try { handled = await panelCleanup(); } catch (e) {}

  if (!handled) {
    const upResp = await httpPost(
      base + "/api/v1/envs/import", auth,
      JSON.stringify({
        mode: "merge",
        envs: [{ name: "JD_COOKIE", value: value, remarks: remarks, enabled: true }],
      })
    );
    if (upResp.status < 200 || upResp.status >= 300) {
      throw new Error("面板返回状态码 " + upResp.status);
    }
    try {
      await httpPost(base + "/api/v1/envs/import", auth,
        JSON.stringify({
          mode: "merge_value",
          envs: [{ name: "JD_COOKIE", value: value, remarks: remarks, enabled: true }],
        }));
    } catch (e) {}
    // merge 之后再清一遍：万一刚才并发又建出重复，这里收尾删掉。
    try { handled = await panelCleanup(); } catch (e) {}
  }





  // 抓到 unionId 时同步写 JDOOOK 认的 KDXG_UNIONID（pt_pin=unionId，多账号合并一条）
  if (f.unionId) {
    try {
      const kResp = await httpReq("GET", base + "/api/v1/envs?all=true&name=KDXG_UNIONID", auth, "");
      const kParsed = JSON.parse(kResp.body);
      const kRows = (Array.isArray(kParsed) ? kParsed : (kParsed.data && (kParsed.data.list || kParsed.data.items || kParsed.data)) || [])
        .filter((e) => e.name === "KDXG_UNIONID");
      const pairs = {};
      for (const e of kRows) for (const seg of String(e.value || "").split(/[&\n]/)) {
        const i = seg.indexOf("="); if (i > 0) pairs[canonicalPin(seg.slice(0, i))] = seg.slice(i + 1);
      }
      pairs[pin] = f.unionId;
      const kValue = Object.keys(pairs).map((k) => k + "=" + pairs[k]).join("&");
      if (kRows.length) {
        await httpReq("PUT", base + "/api/v1/envs/" + kRows[0].id, auth,
          JSON.stringify({ name: "KDXG_UNIONID", value: kValue, remarks: "多账号", enabled: true }));
        for (const dup of kRows.slice(1)) {
          try { await httpReq("DELETE", base + "/api/v1/envs/" + dup.id, auth, ""); } catch (e) {}
        }
      } else {
        await httpPost(base + "/api/v1/envs/import", auth,
          JSON.stringify({ mode: "merge", envs: [{ name: "KDXG_UNIONID", value: kValue, remarks: "多账号", enabled: true }] }));
      }
    } catch (e) {}
  }

  storeWrite(storeKey, JSON.stringify({ value: value, pt_pin: f.pt_pin, pt_key: f.pt_key, time: now, notifyTime: now, pushTime: now }));
  notify("✅ 京东 CK 已更新", "👤 账号：" + remarks + "\n📦 面板：呆呆面板 · JD_COOKIE" + (missing.length ? "\n🧩 参数：缺 " + missing.join("/") + "，JDOOOK 可能跳过" : "\n🧩 参数：全参数齐全") + (handled ? "\n🔁 去重：已清理，只保留一条" : "\n🔁 去重：未确认，请看面板是否仍有重复") + "\n🕐 时间：" + nowText());
}

main()
  .catch((e) => {
    notify("❌ 京东 CK 上传失败", "👤 账号：" + (CURRENT_PIN || "未知账号") + "\n⚠️ 原因：" + String(e && e.message ? e.message : e) + "\n🕐 时间：" + nowText());
  })
  .finally(async () => {
    try { await Promise.all(PUSH_PENDING); } catch (e) {}
    $done({});
  });
