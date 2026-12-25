# 京东 CK 上传模块

打开京东 App 时自动抓取全参数（pt_key / pt_pin / User-Agent / uuid / x-api-eid-token / wg-sdk-token / d_brand / d_model / osVersion / build / clientVersion / area / lng / lat），上传到面板的 `JD_COOKIE` 环境变量，适用于 [JDOOOK](https://github.com/addasx233/JDOOOK) 等需要全参数的脚本库。只上传 UA 以 jdapp 开头的京东 App 请求存 JD_COOKIE，微信小程序（MicroMessenger UA）的 CK 被过滤、不会覆盖 App CK。快递小哥 unionId：微信打开京东快递小哥进抽奖页点签到，脚本抓 qiwei-front.jdl.com 的 /jingxiaoge/lottery/signIn 或 join 请求体里的 unionId（shareUnionId 不取）先缓存并通知，30 分钟内打开京东 App 自动写入 KDXG_UNIONID（pt_pin=unionId，多账号合并一条）。

## 用到的工具（下载地址）

| 工具 | 平台 | 下载 / GitHub |
| --- | --- | --- |
| FlClash | 安卓 / Windows / macOS / Linux | GitHub：https://github.com/concord-net/FlClash ，下载：https://github.com/concord-net/FlClash/releases/latest （安卓选 android-arm64.apk） |
| Shadowrocket（小火箭） | iOS | App Store（非大陆区）：https://apps.apple.com/us/app/shadowrocket/id932747118 |
| Surge | iOS / macOS | 官网：https://nssurge.com/ ，App Store：https://apps.apple.com/us/app/id1442620678 |
| Loon | iOS | 官网：https://nsloon.app/ ，手册：https://loon0x00.github.io/LoonManual/ ，App Store 非大陆区搜 Loon |
| Quantumult X | iOS | 官网：https://quantumult.app/x ，App Store：https://apps.apple.com/us/app/id1443988620 |
| Tampermonkey（油猴） | 浏览器扩展 | 官网：https://www.tampermonkey.net/ |
| Kiwi Browser | 安卓 | GitHub：https://github.com/kiwibrowser/src.next/releases |
| 狐猴浏览器（Lemur） | 安卓 | 官网：https://lemurbrowser.com/app/zh/ |
| 呆呆面板 | 服务器 / NAS | GitHub：https://github.com/linzixuanzz/daidai-panel ，下载：https://github.com/linzixuanzz/daidai-panel/releases |
| 青龙面板 | 服务器 / NAS | GitHub：https://github.com/whyour/qinglong ，文档：https://qinglong.online |
| JDOOOK 脚本库 | 面板订阅 | GitHub：https://github.com/addasx233/JDOOOK |

iOS 代理工具在中国大陆区 App Store 没有，需用非大陆区 Apple ID 下载；别用共享账号、别装破解版。


功能：

- 同账号只保留一条，自动去重清理
- 更新后自动启用，禁用状态也会恢复启用
- CK 没变化不重复上传
- 通知格式：「✅ 京东 CK 已更新」/「♻️ 京东 CK 未变化」/「❌ 京东 CK 上传失败」，正文分行显示账号、面板、参数、去重和时间

先选你的面板（呆呆 / 青龙），再选你用的客户端版本导入，不要同时启用多个。

> 通知说明：只有 FlClash 版带 TG / PushPlus / Webhook 推送通知。

---

# 一、[呆呆面板](https://github.com/linzixuanzz/daidai-panel)

面板配置：呆呆 Open API 建应用，勾选 envs 权限，拿到 app_key / app_secret。

## 呆呆面板 · FlClash（带推送通知）

- 京东CK·呆呆·TG
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/flclash/jd_daidai_tg.sgmodule`
- 京东CK·呆呆·PushPlus
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/flclash/jd_daidai_pushplus.sgmodule`
- 京东CK·呆呆·Webhook
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/flclash/jd_daidai_webhook.sgmodule`

模块设置填：`panel_url`、`app_key`、`app_secret`，再填对应通知项（tg_token/tg_chat、pushplus_token/pushplus_channel、webhook_url）。

## 呆呆面板 · 小火箭 Shadowrocket

- 京东CK·呆呆·小火箭
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/shadowrocket/jd_daidai_shadowrocket.sgmodule`
- 京东CK·呆呆·小火箭TG
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/shadowrocket/jd_daidai_shadowrocket_tg.sgmodule`
- 京东CK·呆呆·小火箭PushPlus
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/shadowrocket/jd_daidai_shadowrocket_pushplus.sgmodule`
- 京东CK·呆呆·小火箭Webhook
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/shadowrocket/jd_daidai_shadowrocket_webhook.sgmodule`
- 单脚本模式配置片段
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/shadowrocket/jd_daidai_shadowrocket_config.txt`

导入后编辑模块 argument：`panel_url=http://你的面板IP:5700&app_key=xxx&app_secret=xxx`，通知版再加对应项：TG 加 `&tg_token=xxx&tg_chat=xxx`，PushPlus 加 `&pushplus_token=xxx&pushplus_channel=qq`，Webhook 加 `&webhook_url=https://你的webhook地址`（地址带 & 写成 %26）。

## 呆呆面板 · Surge / Loon

- 京东CK·呆呆·iOS
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/ios/jd_daidai_ios.sgmodule`
- 京东CK·呆呆·iOSTG
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/ios/jd_daidai_ios_tg.sgmodule`
- 京东CK·呆呆·iOSPushPlus
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/ios/jd_daidai_ios_pushplus.sgmodule`
- 京东CK·呆呆·iOSWebhook
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/ios/jd_daidai_ios_webhook.sgmodule`

模块设置填：`panel_url`、`app_key`、`app_secret`，通知版再填对应通知项。

## 呆呆面板 · Quantumult X

- 京东CK·呆呆·QX
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/quantumultx/jd_daidai_qx.conf`
- 京东CK·呆呆·TG（QX）
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/quantumultx/jd_daidai_tg_qx.conf`
- 京东CK·呆呆·PushPlus（QX）
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/quantumultx/jd_daidai_pushplus_qx.conf`
- 京东CK·呆呆·Webhook（QX）
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/quantumultx/jd_daidai_webhook_qx.conf`

BoxJS 键名：`jd_panel_url`、`jd_app_key`、`jd_app_secret`，通知版再加 `jd_tg_token`/`jd_tg_chat`、`jd_pushplus_token`/`jd_pushplus_channel` 或 `jd_webhook_url`。

---

# 二、[青龙面板](https://github.com/whyour/qinglong)

面板配置：青龙系统设置 → 应用设置建应用，勾选 envs 权限，拿到 client_id / client_secret。

## 青龙面板 · FlClash（带推送通知）

- 京东CK·青龙·TG
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/flclash/jd_qinglong_tg.sgmodule`
- 京东CK·青龙·PushPlus
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/flclash/jd_qinglong_pushplus.sgmodule`
- 京东CK·青龙·Webhook
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/flclash/jd_qinglong_webhook.sgmodule`

模块设置填：`ql_url`、`client_id`、`client_secret`，再填对应通知项（tg_token/tg_chat、pushplus_token/pushplus_channel、webhook_url）。

## 青龙面板 · 小火箭 Shadowrocket

- 京东CK·青龙·小火箭
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/shadowrocket/jd_qinglong_shadowrocket.sgmodule`
- 京东CK·青龙·小火箭TG
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/shadowrocket/jd_qinglong_shadowrocket_tg.sgmodule`
- 京东CK·青龙·小火箭PushPlus
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/shadowrocket/jd_qinglong_shadowrocket_pushplus.sgmodule`
- 京东CK·青龙·小火箭Webhook
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/shadowrocket/jd_qinglong_shadowrocket_webhook.sgmodule`
- 单脚本模式配置片段
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/shadowrocket/jd_qinglong_shadowrocket_config.txt`

导入后编辑模块 argument：`ql_url=http://你的面板IP:5700&client_id=xxx&client_secret=xxx`，通知版再加对应项：TG 加 `&tg_token=xxx&tg_chat=xxx`，PushPlus 加 `&pushplus_token=xxx&pushplus_channel=qq`，Webhook 加 `&webhook_url=https://你的webhook地址`（地址带 & 写成 %26）。

## 青龙面板 · Surge / Loon

- 京东CK·青龙·iOS
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/ios/jd_qinglong_ios.sgmodule`
- 京东CK·青龙·iOSTG
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/ios/jd_qinglong_ios_tg.sgmodule`
- 京东CK·青龙·iOSPushPlus
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/ios/jd_qinglong_ios_pushplus.sgmodule`
- 京东CK·青龙·iOSWebhook
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/ios/jd_qinglong_ios_webhook.sgmodule`

模块设置填：`ql_url`、`client_id`、`client_secret`，通知版再填对应通知项。

## 青龙面板 · Quantumult X

- 京东CK·青龙·QX
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/quantumultx/jd_qinglong_qx.conf`
- 京东CK·青龙·TG（QX）
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/quantumultx/jd_qinglong_tg_qx.conf`
- 京东CK·青龙·PushPlus（QX）
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/quantumultx/jd_qinglong_pushplus_qx.conf`
- 京东CK·青龙·Webhook（QX）
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/quantumultx/jd_qinglong_webhook_qx.conf`

BoxJS 键名：`jd_ql_url`、`jd_client_id`、`jd_client_secret`，通知版再加 `jd_tg_token`/`jd_tg_chat`、`jd_pushplus_token`/`jd_pushplus_channel` 或 `jd_webhook_url`。

---

# 三、客户端使用说明

## [FlClash](https://github.com/concord-net/FlClash/releases/latest)（点链接下载，安卓选 android-arm64.apk）

1. FlClash 更新到带 MITM 功能的版本（v0.9.6+）。
2. 工具 → MITM → 证书：生成 CA 证书并安装；安卓需 root 把 CA 移入系统证书存储（Magisk 证书模块），京东 App 才会信任。
3. MITM 主机名只填 `api.m.jd.com`；选项建议：阻止 QUIC 开、HTTP/2 开、跳过服务器证书验证关。
4. 工具 → MITM → 模块：粘贴订阅地址导入，启用模块，出口选 DIRECT。
5. 打开模块设置填写面板和通知信息（只保存在手机本地，不要把密钥发给任何人）。
6. 开启 FlClash 连接和 MITM，打开京东 App「我的」页面，收到「✅ 京东 CK 已更新」通知即完成，去面板确认 `JD_COOKIE` 更新时间。
7. 以后脚本更新：在 FlClash 模块详情里点更新即可，设置不会丢失。

通知配置项（仅 FlClash 版）：

| 设置项 | 说明 |
|---|---|
| tg_token | Telegram Bot Token（@BotFather 创建） |
| tg_chat | Telegram chat_id，先给机器人发一条消息再获取 |
| pushplus_token | PushPlus token |
| pushplus_channel | PushPlus 渠道，自己选：qq（QQ 机器人）/ wechat（微信公众号）/ clawbot（微信 ClawBot）/ cp（企业微信）/ mail（邮箱）/ sms（短信）/ webhook，默认 qq |
| webhook_url | Webhook 地址，成功/重复/失败时 POST JSON {title, content, text}；地址里带 & 要写成 %26 |

PushPlus 微信 ClawBot 需先在 PushPlus 个人中心扫码绑定并主动发一条消息激活；每推送 10 条或每 24 小时需再主动对话一次，通知频繁时不如 QQ 渠道省事。

## [小火箭 Shadowrocket](https://apps.apple.com/us/app/shadowrocket/id932747118) 详细教程（非大陆区 App Store 下载）

小火箭没有模块设置界面，面板信息要写在模块的 argument 里，导入后编辑一次即可。

方式一：模块导入（推荐）

1. 打开小火箭，底部「配置」，确认当前使用的是你平时用的配置（不要新建空白配置）。
2. 在当前配置上点 ⓘ 进入详情，找到「模块」→「+」，粘贴订阅地址导入；呆呆和青龙选一个，不要两个都开。
3. 导入后点开这个模块编辑，把 argument 里的占位符改成你自己的面板信息，`&` 是分隔符必须保留，地址结尾不要加 `/`。
4. 保存后确认模块开关是打开状态。
5. 生成并安装 CA 证书（位置在小火箭的配置详情里，不在底部「设置」页）：
   - 小火箭底部「配置」→ 当前配置点 ⓘ 进详情 →「HTTPS 解密」→「证书」→「生成新的 CA 证书」。
   - 生成后点「安装证书」，按提示允许下载描述文件。
   - 打开 iOS「设置」，顶部会出现「已下载描述文件」，点进去安装；没有的话去「设置 → 通用 → VPN 与设备管理」里找刚下载的描述文件安装。
   - 再到「设置 → 通用 → 关于本机 → 证书信任设置」，把 Shadowrocket 证书的信任开关打开。这一步不做，解密不生效。
6. 回到小火箭，配置详情 → HTTPS 解密，打开开关；MITM 主机名里应包含 `api.m.jd.com`（模块已带，没有就手动加）。
7. 打开小火箭连接开关，打开京东 App「我的」页面逛一下。
8. 去面板看 `JD_COOKIE` 的更新时间和备注（备注是京东账号），更新了就是成功；同账号只会保留一条。

排查：

- 面板没更新：先看小火箭日志里有没有 jd_full_upload 的报错；没有日志多半是 HTTPS 解密没开或证书没信任。
- 提示配置未填：argument 里的占位符没改，或 `&` 被删了。
- 上传失败：检查面板地址手机能不能访问、密钥对不对、应用有没有勾 envs 权限。
- 京东打不开：证书信任没打开，或 MITM 主机名填了 `*.jd.com`，只留 `api.m.jd.com`。

方式二：单脚本模式（自己往配置文件里加）

把配置片段里的 [Script] 和 [MITM] 两段合并进配置文件（已有同名段落就把内容加进去，不要重复建段），argument 改成自己的面板信息，证书和 HTTPS 解密步骤同上。效果和模块版一样，更新脚本需自己改配置。

## [Surge](https://nssurge.com/) / [Loon](https://nsloon.app/)

导入订阅地址 → 模块设置里填面板三项 → 生成并安装 CA 证书，在 iOS「设置 → 通用 → 关于本机 → 证书信任设置」打开信任 → 当前配置开启 HTTPS 解密，MITM 主机名包含 api.m.jd.com → 打开京东 App 测试。

## [Quantumult X](https://apps.apple.com/us/app/id1443988620)

配置 → 重写 → 引用资源，粘贴订阅地址导入 → 开启重写和 MitM，安装并信任 CA 证书 → 面板配置写在 BoxJS → 打开京东 App 测试。

---

# 四、说明

- 密钥只填在手机模块设置 / BoxJS 里，仓库脚本不含任何密钥。
- PushPlus 的 QQ 机器人渠道只显示通知标题，点详情看正文。
- CK 未变化时发「♻️ 京东 CK 未变化」通知，同一账号 10 分钟内最多一次；更新成功和上传失败不受此限制。

通知格式：成功「✅ 京东 CK 已更新」、未变化「♻️ 京东 CK 未变化」、失败「❌ 京东 CK 上传失败」，正文分行显示账号、面板、参数、去重和时间。

## 快递小哥 unionId 抓取（KDXG_UNIONID）

unionId 在微信京东快递小哥小程序里，京东 App 里没有，所以要分两步：先在微信抓，再打开京东 App 对号写入。脚本抓的是 `qiwei-front.jdl.com` 的 `/jingxiaoge/lottery/signIn` 或 `/jingxiaoge/lottery/join` 请求体里的 `unionId`（`shareUnionId` 是分享人的，不取）。这个请求没有 pt_pin，脚本先把 unionId 缓存 30 分钟，接下来打开京东 App 抓到哪个账号，就写到哪个账号名下，面板变量 `KDXG_UNIONID`，格式 `pt_pin=unionId`，多账号用 `&` 合并成一条。

单账号：
1. 微信打开京东快递小哥，进抽奖页点一次签到。收到「📦 unionId 已抓到」通知就是抓到了。
2. 30 分钟内打开京东 App，逛一下「我的」页面。收到「✅ 京东 CK 已更新」且正文有「📦 unionId：已抓到，已写 KDXG_UNIONID」，就是写好了。
3. 面板里确认 `KDXG_UNIONID` 有值，再建定时任务跑 JDOOOK 的 `jd_kdxg.py`。

多账号（重要，一个一个来，不要批量）：
- 缓存里同时只能放一个 unionId，它会写给接下来打开京东 App 的那个账号。所以必须一个账号走完两步，再换下一个。
1. 微信切到账号 A 对应的微信号，打开京东快递小哥抽奖页签到，收到「📦 unionId 已抓到」。
2. 京东 App 切到账号 A，打开逛一下「我的」，确认通知里账号是 A、且有「已写 KDXG_UNIONID」。
3. 微信切到账号 B 对应的微信号，重复签到抓取；京东 App 切到账号 B，打开确认写入。
4. 面板 `KDXG_UNIONID` 最后应是 `A的pt_pin=unionIdA&B的pt_pin=unionIdB` 一条。
- 注意：不要先把两个微信都签到完再开京东 App，缓存会被后一个覆盖，unionId 会写错账号。微信号和京东账号的对应关系自己记清，脚本分不出来。

## 网页 CK 浏览器脚本（WEBJD_COOKIE）

`WEBJD_COOKIE` 只给网页签到中心用：www.jd.com 登录后的 Cookie，里面要有 thor；账号名用 pin，没有就用 _pst；多账号用 & 或换行；不认手机端 pt_key。thor 是 HttpOnly，MITM 模块抓不到，用油猴脚本读。

安装地址：`https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/webck/jd_webck.user.js`

1. 安卓用 [Kiwi Browser](https://github.com/kiwibrowser/src.next/releases) 或[狐猴浏览器](https://lemurbrowser.com/app/zh/)装 [Tampermonkey](https://www.tampermonkey.net/) 扩展，iPhone 用 Safari 的 Userscripts 扩展。
2. 打开安装地址，点安装。Tampermonkey 设置里配置模式改「高级」，「允许脚本访问 Cookie」改成「全部」，不然读不到 HttpOnly 的 thor。
3. 打开 www.jd.com 登录京东，点页面右下角「同步网页CK」按钮。
4. 第一次依次填面板类型（daidai 或 qinglong）、面板地址、app_key/client_id、app_secret/client_secret，填完记住，密钥只存在浏览器本地。
5. 提示「✅ 网页 CK 已同步」后，去面板确认 `WEBJD_COOKIE` 有值、备注是账号。

网页 CK 更新通知标题为「🌐 京东网页 CK 已同步」，与 App 全参数的「✅ 京东 CK 已更新」区分；同一账号 10 分钟内最多一次，同步本身不受影响。
