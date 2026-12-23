# WSKEY 网页 CK 教程

把京东 WSKEY 自动同步到面板，再定时转换成网页版 JD_COOKIE（只有 pt_key/pt_pin，没有全参数，JDOOOK 不能用）。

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

每天运行一次即可，例如 cron `0 9 * * *`，命令按面板订阅后的脚本路径填写。转换成功后同账号 `JD_COOKIE` 会更新为网页版 CK 并自动启用，日志打印「✅ 账号 转换成功」。

## 五、注意事项

- 转换会覆盖同账号 `JD_COOKIE`：跑 JDOOOK 全参数的账号不要开转换任务，否则全参数会被网页 CK 冲掉。建议网页 CK 用另一个账号，或只存 JD_WSCK 不开转换。
- wskey 和 CK 都是登录凭证，不要外发、不要截图露出。
- 转换失败先看日志：签名服务不通、wskey 失效、面板变量没配齐是最常见原因。
