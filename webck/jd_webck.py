# cron: 0 */6 * * *
# name: 网页CK保活
"""网页 CK 保活：每 6 小时校验 WEBJD_COOKIE 每个账号的 thor，
有效就访问京东网页续期、下发新字段写回面板；失效只打印提醒，靠油猴脚本重新同步。
面板环境变量：DAIDAI_URL、DAIDAI_APP_KEY、DAIDAI_APP_SECRET（不填只保活不写回）。
依赖：requests
"""
import os
import re

import requests

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/120.0 Safari/537.36")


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
    # 严格校验：用户信息接口能返回 pin 才算有效（www 首页未登录也返回 200）
    r = s.get("https://passport.jd.com/user/petName/getUserInfoForMiniJd.action?callback=x",
              headers={"Cookie": cookie_str}, timeout=20, allow_redirects=False)
    valid = r.status_code == 200 and '"pin"' in r.text
    if not valid:
        print("校验响应：", r.status_code, r.text[:150])
    if valid:
        for url in ("https://home.jd.com/", "https://www.jd.com/"):
            resp = s.get(url, headers={"Cookie": cookie_str}, timeout=20, allow_redirects=False)
            for c in resp.cookies:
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


def main():
    existing = os.environ.get("WEBJD_COOKIE", "")
    accounts = [a.strip() for a in re.split(r"[&\n]", existing) if "thor=" in a]
    if not accounts:
        print("WEBJD_COOKIE 为空，先用油猴脚本同步一次")
        return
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
            print(f"{pin} 已失效，请用油猴脚本重新同步")
            out.append(acc)
    if changed_any:
        panel_write("&".join(out))


if __name__ == "__main__":
    main()
