# cron: 0 */6 * * *
# name: 网页CK扫码保活
"""网页 CK 扫码 + 保活一体脚本。
定时运行（每 6 小时）：校验 WEBJD_COOKIE 里每个账号的 thor，
有效就访问京东网页续期、下发新字段写回；失效的账号在日志打印二维码，
京东 App 扫码确认后自动合并写入（多账号保留其他账号）。
手动运行同理：失效才出二维码。

面板环境变量：
  DAIDAI_URL / DAIDAI_APP_KEY / DAIDAI_APP_SECRET  面板 Open API（勾 envs），写回用
  WEBJD_COOKIE  现有值（合并保留其他账号，可空）
依赖：requests；打印二维码需要 Pillow（面板依赖里装 pillow）
"""
import io
import json
import os
import re
import sys
import time

import requests

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
REFERER = "https://passport.jd.com/uc/login?ltype=3"


def print_qr(png_bytes):
    try:
        from PIL import Image
    except ImportError:
        print("缺少 Pillow 依赖，无法在日志打印二维码；面板依赖里装 pillow 后重试")
        return False
    img = Image.open(io.BytesIO(png_bytes)).convert("L")
    w, h = img.size
    px = img.load()
    # 模块像素数 = 中间一行黑白游程长度的最大公约数
    import math
    runs, cur = [], None
    for x in range(w):
        v = px[x, h // 2] < 128
        if cur and cur[0] == v:
            cur[1] += 1
        else:
            cur = [v, 1]
            runs.append(cur)
    scale = 0
    for _, ln in runs:
        scale = math.gcd(scale, ln)
    n = w // scale
    print("请用京东 App 扫码登录（二维码约 2 分钟有效）：")
    # 四象限块 2x2 模块拼一字符，每字符横向重复两次抵消面板字体拉伸
    def dark(x, y):
        if x < 0 or y < 0 or x >= n or y >= n:
            return False
        return px[x * scale + scale // 2, y * scale + scale // 2] < 128
    quad = {(0,0,0,0):" ",(1,0,0,0):"▘",(0,1,0,0):"▝",(1,1,0,0):"▀",
            (0,0,1,0):"▖",(1,0,1,0):"▌",(0,1,1,0):"▞",(1,1,1,0):"▛",
            (0,0,0,1):"▗",(1,0,0,1):"▚",(0,1,0,1):"▐",(1,1,0,1):"▜",
            (0,0,1,1):"▄",(1,0,1,1):"▙",(0,1,1,1):"▟",(1,1,1,1):"█"}
    for y in range(-2, n + 2, 2):
        row = ""
        for x in range(-2, n + 2, 2):
            c = quad[(dark(x,y),dark(x+1,y),dark(x,y+1),dark(x+1,y+1))]
            row += c + c
        print(row)
    return True


def parse_cookie(s):
    d = {}
    for part in s.split(";"):
        part = part.strip()
        if "=" in part:
            k, v = part.split("=", 1)
            d[k.strip()] = v.strip()
    return d


def keepalive(cookie_str):
    """校验并续期一个账号。返回 (是否有效, 合并后的 Cookie, 刷新字段)。"""
    jar = parse_cookie(cookie_str)
    changed = []
    s = requests.Session()
    s.headers.update({"User-Agent": UA})
    # 严格校验：用户信息接口能返回 pin 才算有效（www 首页未登录也返回 200，不能作数）
    valid = False
    r = s.get("https://passport.jd.com/user/petName/getUserInfoForMiniJd.action?callback=x",
              headers={"Cookie": cookie_str}, timeout=20, allow_redirects=False)
    if r.status_code == 200 and '"pin"' in r.text:
        valid = True
    if valid:
        for url in ("https://home.jd.com/", "https://www.jd.com/"):
            r = s.get(url, headers={"Cookie": cookie_str}, timeout=20, allow_redirects=False)
            for c in r.cookies:
                if jar.get(c.name) != c.value:
                    jar[c.name] = c.value
                    changed.append(c.name)
    return valid, "; ".join(f"{k}={v}" for k, v in jar.items()) + ";", changed


def panel_write(value):
    base = os.environ.get("DAIDAI_URL", "").rstrip("/")
    key = os.environ.get("DAIDAI_APP_KEY", "")
    secret = os.environ.get("DAIDAI_APP_SECRET", "")
    if not (base and key and secret):
        print("未配置 DAIDAI_URL/APP_KEY/APP_SECRET，无法自动写回")
        return False
    r = requests.post(base + "/api/v1/open-api/token",
                      json={"app_key": key, "app_secret": secret}, timeout=20)
    token = (r.json().get("data") or {}).get("token") or r.json().get("token")
    auth = {"Authorization": "Bearer " + token}
    rows = requests.get(base + "/api/v1/envs?all=true&name=WEBJD_COOKIE", headers=auth, timeout=20).json()
    rows = rows if isinstance(rows, list) else (rows.get("data") or {}).get("list") or []
    rows = [e for e in rows if e.get("name") == "WEBJD_COOKIE"]
    if rows:
        requests.put(base + f"/api/v1/envs/{rows[0]['id']}", headers=auth, timeout=20,
                     json={"name": "WEBJD_COOKIE", "value": value, "remarks": "多账号", "enabled": True})
        for dup in rows[1:]:
            requests.delete(base + f"/api/v1/envs/{dup['id']}", headers=auth, timeout=20)
    else:
        requests.post(base + "/api/v1/envs/import", headers=auth, timeout=20,
                      json={"mode": "merge", "envs": [
                          {"name": "WEBJD_COOKIE", "value": value, "remarks": "多账号", "enabled": True}]})
    print("已写入面板 WEBJD_COOKIE")
    return True


def qr_login():
    s = requests.Session()
    s.headers.update({"User-Agent": UA, "Referer": REFERER})
    r = s.get("https://qr.m.jd.com/show", params={"appid": 133, "size": 300, "t": int(time.time() * 1000)}, timeout=20)
    cookies = s.cookies.get_dict()
    smdl = cookies.get("wlfstk_smdl") or cookies.get("wlfstk_smdl_v2")
    if not smdl:
        print("没拿到二维码会话标识，京东接口可能改版了。响应 Cookie 名：", list(cookies))
        return None, None
    if not print_qr(r.content):
        return None, None
    ticket = None
    for _ in range(60):
        time.sleep(2)
        c = s.get("https://qr.m.jd.com/check",
                  params={"appid": 133, "token": smdl, "callback": "jsonp", "r": int(time.time() * 1000)},
                  timeout=20)
        m = re.search(r"\{.*\}", c.text)
        data = json.loads(m.group()) if m else {}
        code = data.get("code")
        if code == 200:
            ticket = data.get("ticket")
            break
        if code == 202:
            print("已扫码，请在手机上确认登录")
        elif code not in (201,):
            print("扫码状态：", code, data.get("msg", ""))
    if not ticket:
        print("二维码过期或未确认，重新运行脚本再扫")
        return None, None
    v = s.get("https://passport.jd.com/uc/qrCodeTicketValidation",
              params={"t": ticket, "ReturnUrl": "https://union.jd.com/index", "callback": "jsonp"},
              headers={"Referer": "https://passport.jd.com/uc/login?ltype=logout"},
              timeout=20)
    print("换取登录态响应：", v.status_code, v.text[:200])
    jar = {}
    for resp in list(v.history) + [v]:
        for c in resp.cookies:
            jar[c.name] = c.value
    jar.update(s.cookies.get_dict())
    # 再访问首页补齐 thor 等字段
    for url in ("https://www.jd.com/", "https://home.jd.com/"):
        resp = s.get(url, timeout=20)
        for r2 in list(resp.history) + [resp]:
            for c in r2.cookies:
                jar[c.name] = c.value
    jar.update(s.cookies.get_dict())
    if "thor" not in jar:
        print("登录成功但没拿到 thor，拿到的字段：", list(jar))
        return None, None
    pin = jar.get("pin") or jar.get("_pst") or "未知账号"
    new_cookie = "; ".join(f"{k}={v}" for k, v in jar.items()) + ";"
    print(f"登录成功：{pin}，字段 {len(jar)} 个，含 thor")

    return pin, new_cookie


def main():
    existing = os.environ.get("WEBJD_COOKIE", "")
    accounts = [a.strip() for a in re.split(r"[&\n]", existing) if "thor=" in a]
    out, changed_any = [], False
    for acc in accounts:
        jar = parse_cookie(acc)
        pin = jar.get("pin") or jar.get("_pst") or "未知账号"
        valid, merged, changed = keepalive(acc)
        if valid:
            print(f"{pin} 有效，已保活，刷新字段：{changed or '无'}")
            out.append(merged)
            changed_any = changed_any or bool(changed)
        else:
            print(f"{pin} 已失效，请扫码重新登录")
            new_pin, new_cookie = qr_login()
            if new_cookie:
                out.append(new_cookie)
                changed_any = True
            else:
                out.append(acc)
    if not accounts:
        print("WEBJD_COOKIE 为空，直接扫码登录")
        pin, cookie = qr_login()
        if cookie:
            out.append(cookie)
            changed_any = True
    if changed_any and out:
        panel_write("&".join(out))


if __name__ == "__main__":
    main()
