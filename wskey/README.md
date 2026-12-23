# WSKEY 网页 CK 教程

把京东 WSKEY 自动同步到面板，再定时转换成 pt_key/pt_pin 形式的 JD_COOKIE（没有全参数，JDOOOK 不能用；这不是网页签到中心的 WEBJD_COOKIE）。

## 一、抓取 WSKEY（自动）

不用单独装模块：本仓库所有抓取脚本（呆呆/青龙 × FlClash/小火箭/Surge·Loon/Quantumult X × TG/PushPlus/Webhook/本地通知）在抓到 wskey 时，会自动把下面格式同步到面板变量 `JD_WSCK`，备注为账号：

```
pin=账号;wskey=xxx;
```

1. 按主 README 导入对应面板和客户端的模块，填好面板设置。
2. 打开京东 App 逛一下；没抓到就去「我的 → 右上角设置 → 账号与安全 → 了解更多安全级别」页面触发。
3. 通知里出现「🔑 WSKEY：已同步 JD_WSCK」即成功，去面板确认 `JD_WSCK` 有值。
4. wskey 过期后重新打开京东抓一次即可，脚本会自动覆盖更新。

## 二、订阅转换脚本

脚本直链：

```
https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/wskey/wskey_convert.py
```

青龙订阅整个仓库：

```
ql repo https://github.com/zhurui360-dot/jd-ck-module.git "wskey"
```

呆呆面板添加订阅填仓库地址：

```
https://github.com/zhurui360-dot/jd-ck-module
```

脚本在 `wskey` 文件夹里，文件名为 `wskey_convert.py`。

## 三、配置环境变量

| 变量 | 说明 |
| --- | --- |
| `JD_WSCK` | 抓取脚本自动同步，不用手填；多账号每条一条、备注为账号 |
| `WSKEY_SIGN_URL` | 京东签名服务地址，GET 返回含 sign/st/uuid 等参数的 JSON，必填 |
| `PANEL_TYPE` | `daidai` 或 `qinglong` |
| `PANEL_URL` / `APP_KEY` / `APP_SECRET` | 呆呆 Open API，应用勾选 envs 权限 |
| `QL_URL` / `QL_CLIENT_ID` / `QL_CLIENT_SECRET` | 青龙 Open API，应用勾选 envs 权限 |

没有签名服务时，青龙可改订阅现成转换脚本（如 tianyathomas/autoscripts 的 wskey/wskey.py），它自带签名处理。

## 四、建定时任务

每 2 小时运行一次，cron `0 */2 * * *`，命令按面板订阅后的脚本路径填写。转换成功后同账号 `JD_COOKIE` 会更新为 pt_key 形式 CK 并自动启用，日志打印「✅ 账号 转换成功」。

## 五、注意事项

- `WEBJD_COOKIE` 只给网页签到中心用，是 www.jd.com 登录后的 Cookie、里面要有 thor，账号名用 pin、没有就用 _pst，多账号用 & 或换行，不认手机端 pt_key；抓取模块访问 www.jd.com 时自动同步。WSKEY 转换出来的是 pt_key 形式，写 JD_COOKIE，会覆盖同账号全参数，跑 JDOOOK 的账号不要开转换。
- wskey 和 CK 都是登录凭证，不要外发、不要截图露出。
- 转换失败先看日志：签名服务不通、wskey 失效、面板变量没配齐是最常见原因。

三条线分开：全参数 JD_COOKIE 和 WSKEY 转换都是手机端登录态（转换只有 pt_key/pt_pin、没有全参数）；WEBJD_COOKIE 是 www.jd.com 网页登录的 thor Cookie，只给网页签到中心用，WSKEY 不能转换成 thor，只能网页登录后由模块抓取同步。

呆呆订阅时白名单填 `wskey_convert`，只给转换脚本建定时任务（脚本头部已声明 cron 每 2 小时一次），其他抓取脚本不用建任务。
