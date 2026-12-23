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
  if (pick("ql_url")) PANEL_URL = pick("ql_url");
  if (pick("client_id")) APP_KEY = pick("client_id");
  if (pick("client_secret")) APP_SECRET = pick("client_secret");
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
    PUSH_PENDING.push(httpPost(
      "https://www.pushplus.plus/send",
      { "Content-Type": "application/json" },
      JSON.stringify({ token: PUSHPLUS_TOKEN.trim(), title: title, content: body,
        template: "txt", channel: (PUSHPLUS_CHANNEL || "qq").trim().toLowerCase() })
    ).then((resp) => {
      let parsed = null;
      try { parsed = JSON.parse(resp.body); } catch (e) {}
      if (!parsed || parsed.code !== 200) {
        localNotify("PushPlus 推送失败", parsed ? "code=" + parsed.code + " " + (parsed.msg || "") : "HTTP " + resp.status);
      }
    }).catch((e) => localNotify("PushPlus 推送失败", String(e && e.message ? e.message : e))));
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
    wskey: (cookie.match(/wskey=([^;\s]+)/) || [])[1] || "",
    area: bodyField(hay, "area"),
    lng: bodyField(hay, "lng") || bodyField(hay, "longitude"),
    lat: bodyField(hay, "lat") || bodyField(hay, "latitude"),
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


// www.jd.com 网页 Cookie（含 thor）-> WEBJD_COOKIE，只给网页签到中心用，不认手机端 pt_key
async function captureWebCookie(headers, url) {
  if (!/^https:\/\/www\.jd\.com\//.test(url || "")) return false;
  const cookie = headerGet(headers, "Cookie");
  if (!/(?:^|;\s*)thor=/.test(cookie)) return true;
  const pinM = cookie.match(/(?:^|;\s*)pin=([^;\s]+)/) || cookie.match(/(?:^|;\s*)_pst=([^;\s]+)/);
  const pin = canonicalPin(pinM ? pinM[1] : "");
  if (!pin) return true;
  const dedupKey = "jd_web_cookie_" + pin;
  const hash = cookie.length + ":" + cookie.slice(0, 32);
  if (storeRead(dedupKey) === hash) {
    notify("♻️ 网页 CK 未变化", "👤 账号：" + pin + "\n💡 说明：thor 未变化，未重复上传\n🕐 时间：" + nowText());
    return true;
  }
  const base = PANEL_URL.replace(/\/$/, "");

  const tokenResp = await httpReq("GET",
    base + "/open/auth/token?client_id=" + encodeURIComponent(APP_KEY) + "&client_secret=" + encodeURIComponent(APP_SECRET), {}, "");
  const token = (JSON.parse(tokenResp.body).data || {}).token;
  if (!token) throw new Error("获取青龙 token 失败");
  const auth = { "Content-Type": "application/json", Authorization: "Bearer " + token };
  const list = (JSON.parse((await httpReq("GET", base + "/open/envs?searchValue=WEBJD_COOKIE", auth, "")).body).data || [])
    .filter((e) => e.name === "WEBJD_COOKIE" && canonicalPin(e.remarks || "") === pin);
  if (list.length) {
    await httpReq("PUT", base + "/open/envs", auth, JSON.stringify({ id: list[0].id, name: "WEBJD_COOKIE", value: cookie, remarks: pin }));
    await httpReq("PUT", base + "/open/envs/enable", auth, JSON.stringify([list[0].id]));
  } else {
    const resp = await httpReq("POST", base + "/open/envs", auth, JSON.stringify([{ name: "WEBJD_COOKIE", value: cookie, remarks: pin }]));
    if (resp.status < 200 || resp.status >= 300) throw new Error("青龙返回状态码 " + resp.status);
  }

  storeWrite(dedupKey, hash);
  notify("✅ 网页 CK 已更新", "👤 账号：" + pin + "\n📦 面板：青龙面板 · WEBJD_COOKIE\n🧩 参数：含 thor\n🕐 时间：" + nowText());
  return true;
}

async function main() {
  const headers = $request.headers || {};
  const body = typeof $request.body === "string" ? $request.body : "";
  if (await captureWebCookie(headers, $request.url || "")) return;
  let f = extractAll(headers, body, $request.url || "");
  if (!f) return;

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
      notify("⚙️ 京东 CK 未配置", "请先在模块设置里填 ql_url / client_id / client_secret");
    }
    return;
  }

  f.uuid = normalizeUuid(f.uuid, f.pt_pin);

  // 拼成 JDOOOK 认的分号格式，只拼抓到的字段
  const order = ["pt_key", "pt_pin", "User-Agent", "uuid", "x-api-eid-token",
    "wg-sdk-token", "d_brand", "d_model", "osVersion", "build", "clientVersion",
    "area", "lng", "lat"];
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
    if ((last.value === value || sameAccount) && now - (last.time || 0) < COOLDOWN_MS) {
      if (now - (last.notifyTime || 0) > 10 * 1000) {
        storeWrite(storeKey, JSON.stringify({ value: last.value || value, pt_pin: f.pt_pin, pt_key: f.pt_key, time: last.time, notifyTime: now }));
        notify("♻️ 京东 CK 未变化", "👤 账号：" + pin + "\n💡 说明：pt_key 与上次相同，未重复上传" + (missing.length ? "\n🧩 参数：缺 " + missing.join("/") : "") + wskeyNote + "\n🕐 时间：" + nowText());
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
  const tokenResp = await httpReq("GET",
    base + "/open/auth/token?client_id=" + encodeURIComponent(APP_KEY) +
    "&client_secret=" + encodeURIComponent(APP_SECRET), {}, "");
  const token = (JSON.parse(tokenResp.body).data || {}).token;
  if (!token) throw new Error("获取青龙 token 失败，检查 client_id/client_secret 和 envs 权限");
  const auth = { "Content-Type": "application/json", Authorization: "Bearer " + token };

  const listResp = await httpReq("GET", base + "/open/envs?searchValue=JD_COOKIE", auth, "");
  const list = (JSON.parse(listResp.body).data || []).filter((e) => e.name === "JD_COOKIE");
  const mine = list.filter((e) => canonicalPin(e.remarks || "") === pin ||
    (e.value || "").includes("pt_pin=" + pin + ";"));
  let handled = false;
  if (mine.length) {
    const keep = mine[0];
    const putResp = await httpReq("PUT", base + "/open/envs", auth,
      JSON.stringify({ id: keep.id, name: "JD_COOKIE", value: value, remarks: remarks }));
    if (putResp.status >= 200 && putResp.status < 300) {
      handled = true;
      try { await httpReq("PUT", base + "/open/envs/enable", auth, JSON.stringify([keep.id])); } catch (e) {}
      for (const dup of mine.slice(1)) {
        try { await httpReq("DELETE", base + "/open/envs", auth, JSON.stringify([dup.id])); } catch (e) {}
      }
    }
  }
  if (!handled) {
    const resp = await httpReq("POST", base + "/open/envs", auth,
      JSON.stringify([{ name: "JD_COOKIE", value: value, remarks: remarks }]));
    if (resp.status < 200 || resp.status >= 300) throw new Error("青龙返回状态码 " + resp.status);
    try {
      const again = await httpReq("GET", base + "/open/envs?searchValue=JD_COOKIE", auth, "");
      const found = (JSON.parse(again.body).data || [])
        .find((e) => e.name === "JD_COOKIE" && canonicalPin(e.remarks || "") === pin);
      if (found) await httpReq("PUT", base + "/open/envs/enable", auth, JSON.stringify([found.id]));
    } catch (e) {}
  }


  // wskey 一并上传为 JD_WSCK，供面板定时转换网页 CK（抓到才传）
  let wskeyNote = "";
  if (f.wskey) {
    try {
      const wsVal = "pin=" + pin + ";wskey=" + f.wskey + ";";
      const wsList = (JSON.parse((await httpReq("GET", base + "/open/envs?searchValue=JD_WSCK", auth, "")).body).data || [])
        .filter((e) => e.name === "JD_WSCK" && canonicalPin(e.remarks || "") === pin);
      if (wsList.length) {
        await httpReq("PUT", base + "/open/envs", auth, JSON.stringify({ id: wsList[0].id, name: "JD_WSCK", value: wsVal, remarks: remarks }));
        await httpReq("PUT", base + "/open/envs/enable", auth, JSON.stringify([wsList[0].id]));
      } else {
        await httpReq("POST", base + "/open/envs", auth, JSON.stringify([{ name: "JD_WSCK", value: wsVal, remarks: remarks }]));
      }
      wskeyNote = "\n🔑 WSKEY：已同步 JD_WSCK";
    } catch (e) {}
  }
  storeWrite(storeKey, JSON.stringify({ value: value, pt_pin: f.pt_pin, pt_key: f.pt_key, time: now, notifyTime: now }));
  notify("✅ 京东 CK 已更新", "👤 账号：" + remarks + "\n📦 面板：青龙面板 · JD_COOKIE" + (missing.length ? "\n🧩 参数：缺 " + missing.join("/") + "，JDOOOK 可能跳过" : "\n🧩 参数：全参数齐全") + "\n🕐 时间：" + nowText());
}

main()
  .catch((e) => {
    notify("❌ 京东 CK 上传失败", "👤 账号：" + (CURRENT_PIN || "未知账号") + "\n⚠️ 原因：" + String(e && e.message ? e.message : e) + "\n🕐 时间：" + nowText());
  })
  .finally(async () => {
    try { await Promise.all(PUSH_PENDING); } catch (e) {}
    $done({});
  });
