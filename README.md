# 京东 CK 上传模块

打开京东 App 时自动抓取全参数（pt_key / pt_pin / User-Agent / uuid / x-api-eid-token / wg-sdk-token / d_brand / d_model / osVersion / build / clientVersion / area / lng / lat），上传到面板的 `JD_COOKIE` 环境变量，适用于 [JDOOOK](https://github.com/addasx233/JDOOOK) 等需要全参数的脚本库。只上传 UA 以 jdapp 开头的京东 App 请求存 JD_COOKIE，微信小程序（MicroMessenger UA）的 CK 被过滤、不会覆盖 App CK。快递小哥 unionId：微信打开京东快递小哥进抽奖页点签到，脚本抓 qiwei-front.jdl.com 的 /jingxiaoge/lottery/signIn 或 join 请求体里的 unionId（shareUnionId 不取）先缓存并通知，30 分钟内打开京东 App 自动写入 KDXG_UNIONID（pt_pin=unionId，多账号合并一条）。



功能：

- 同账号只保留一条，自动去重清理
- 更新后自动启用，禁用状态也会恢复启用（例外：CK 未变化被去重跳过时不会恢复，要等 pt_key 变化或 6 小时窗口过后的下一次抓取）
- CK 没变化不重复上传
- 通知格式：「✅ 京东 CK 已更新」/「♻️ 京东 CK 未变化」/「❌ 京东 CK 上传失败」，正文分行显示账号、面板、参数、去重和时间

先选你的面板（呆呆 / 青龙），再选你用的客户端版本导入，不要同时启用多个。

> 通知说明：每个客户端都有 TG / PushPlus / Webhook 推送版，本地通知都配了。

---

# 一、呆呆面板

面板配置：呆呆 Open API 建应用，勾选 envs 权限，拿到 app_key / app_secret。

## 呆呆面板 · [FlClash](https://github.com/concord-net/FlClash/releases/latest)（带推送通知）

- 京东CK·呆呆·TG
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/flclash/jd_daidai_tg.sgmodule`
- 京东CK·呆呆·PushPlus
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/flclash/jd_daidai_pushplus.sgmodule`
- 京东CK·呆呆·Webhook
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/flclash/jd_daidai_webhook.sgmodule`

模块设置填：`panel_url`、`app_key`、`app_secret`，再填对应通知项（tg_token/tg_chat、pushplus_token/pushplus_channel、webhook_url）。

## 呆呆面板 · [小火箭 Shadowrocket](https://apps.apple.com/us/app/shadowrocket/id932747118)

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

## 呆呆面板 · [Surge](https://nssurge.com/) / [Loon](https://nsloon.app/)

- 京东CK·呆呆·iOS
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/ios/jd_daidai_ios.sgmodule`
- 京东CK·呆呆·iOSTG
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/ios/jd_daidai_ios_tg.sgmodule`
- 京东CK·呆呆·iOSPushPlus
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/ios/jd_daidai_ios_pushplus.sgmodule`
- 京东CK·呆呆·iOSWebhook
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/ios/jd_daidai_ios_webhook.sgmodule`

模块设置填：`panel_url`、`app_key`、`app_secret`，通知版再填对应通知项。

## 呆呆面板 · [Quantumult X](https://apps.apple.com/us/app/id1443988620)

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

# 二、青龙面板

面板配置：青龙系统设置 → 应用设置建应用，勾选 envs 权限，拿到 client_id / client_secret。

## 青龙面板 · [FlClash](https://github.com/concord-net/FlClash/releases/latest)（带推送通知）

- 京东CK·青龙·TG
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/flclash/jd_qinglong_tg.sgmodule`
- 京东CK·青龙·PushPlus
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/flclash/jd_qinglong_pushplus.sgmodule`
- 京东CK·青龙·Webhook
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/flclash/jd_qinglong_webhook.sgmodule`

模块设置填：`ql_url`、`client_id`、`client_secret`，再填对应通知项（tg_token/tg_chat、pushplus_token/pushplus_channel、webhook_url）。

## 青龙面板 · [小火箭 Shadowrocket](https://apps.apple.com/us/app/shadowrocket/id932747118)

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

## 青龙面板 · [Surge](https://nssurge.com/) / [Loon](https://nsloon.app/)

- 京东CK·青龙·iOS
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/ios/jd_qinglong_ios.sgmodule`
- 京东CK·青龙·iOSTG
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/ios/jd_qinglong_ios_tg.sgmodule`
- 京东CK·青龙·iOSPushPlus
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/ios/jd_qinglong_ios_pushplus.sgmodule`
- 京东CK·青龙·iOSWebhook
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/qinglong/ios/jd_qinglong_ios_webhook.sgmodule`

模块设置填：`ql_url`、`client_id`、`client_secret`，通知版再填对应通知项。

## 青龙面板 · [Quantumult X](https://apps.apple.com/us/app/id1443988620)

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
2. 工具 → MITM → 证书：生成 CA 证书并安装。先按无 root 安装用户证书试，有些安卓没 root 就能抓；抓不到（日志报证书不被信任）再考虑把 CA 移入系统证书存储（需 root，Magisk 证书模块）。
3. MITM 主机名填 `api.m.jd.com` 和 `qiwei-front.jdl.com` 两个（后者是快递小哥 unionId 用的）；选项建议：阻止 QUIC 开、HTTP/2 开、跳过服务器证书验证关。
4. 工具 → MITM → 模块：粘贴订阅地址导入，启用模块，出口选 DIRECT。
5. 打开模块设置填写面板和通知信息（只保存在手机本地，不要把密钥发给任何人）。
6. 开启 FlClash 连接和 MITM，打开京东 App，进「种豆得豆」页面逛一下（全参数要在种豆得豆里才能抓全，只开「我的」可能缺字段），收到「✅ 京东 CK 已更新」通知即完成，去面板确认 `JD_COOKIE` 更新时间。
7. 以后脚本更新：在 FlClash 模块详情里点更新即可，设置不会丢失。

通知配置项（各客户端通知版通用，填法见各客户端说明）：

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
6. 回到小火箭，配置详情 → HTTPS 解密，打开开关；MITM 主机名里应包含 `api.m.jd.com` 和 `qiwei-front.jdl.com`（模块已带，没有就手动加）。
7. 打开小火箭连接开关，打开京东 App，进「种豆得豆」页面逛一下（全参数要在种豆得豆里才能抓全）。
8. 去面板看 `JD_COOKIE` 的更新时间和备注（备注是京东账号），更新了就是成功；同账号只会保留一条。

排查：

- 面板没更新：先看小火箭日志里有没有 jd_full_upload 的报错；没有日志多半是 HTTPS 解密没开或证书没信任。
- 提示配置未填：argument 里的占位符没改，或 `&` 被删了。
- 上传失败：检查面板地址手机能不能访问、密钥对不对、应用有没有勾 envs 权限。
- 京东打不开：证书信任没打开，或 MITM 主机名填了 `*.jd.com`，只留 `api.m.jd.com` 和 `qiwei-front.jdl.com`。

方式二：单脚本模式（自己往配置文件里加）

把配置片段里的 [Script] 和 [MITM] 两段合并进配置文件（已有同名段落就把内容加进去，不要重复建段），argument 改成自己的面板信息，证书和 HTTPS 解密步骤同上。效果和模块版一样，更新脚本需自己改配置。

## [Surge](https://nssurge.com/) / [Loon](https://nsloon.app/)

导入订阅地址 → 模块设置里填面板三项 → 生成并安装 CA 证书，在 iOS「设置 → 通用 → 关于本机 → 证书信任设置」打开信任 → 当前配置开启 HTTPS 解密，MITM 主机名包含 api.m.jd.com 和 qiwei-front.jdl.com → 打开京东 App 测试。

## [Quantumult X](https://apps.apple.com/us/app/id1443988620)

两种填配置的方法，选一种：

方法一（免 BoxJS，推荐）：配置 → 重写 → 重写规则，手动添加一条本地规则，把 xxx 换成自己的面板信息（只存在手机本地，不要发给任何人）：

```
^https://(api\.m\.jd\.com|qiwei-front\.jdl\.com)/ url script-request-body https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/daidai/ios/jd_ck_to_daidai_ios.js#panel_url=http://你的面板IP:5700&app_key=xxx&app_secret=xxx
hostname = api.m.jd.com, qiwei-front.jdl.com
```

通知版把脚本换成通知版脚本，`#` 后面再加 `&tg_token=xxx&tg_chat=xxx`（或 `&pushplus_token=xxx&pushplus_channel=qq`、`&webhook_url=xxx`）。青龙版脚本换成 qinglong 下的，参数名换 `ql_url`/`client_id`/`client_secret`。

方法二（订阅 + BoxJS）：配置 → 重写 → 规则资源，粘贴上面的订阅地址保存（类型选「规则资源」，不要选「重写规则」）。面板配置写在 BoxJS（圈 X 版没有模块设置界面，BoxJS 是给圈 X 脚本存配置的工具）：先在规则资源里再添加 BoxJS 订阅 `https://raw.githubusercontent.com/chavyleung/scripts/master/box/rewrite/boxjs.rewrite.quanx.conf`，断开重连圈 X 后用 Safari 打开 http://boxjs.com 添加键，类型选字符串。呆呆填 `jd_panel_url`、`jd_app_key`、`jd_app_secret`；青龙填 `jd_ql_url`、`jd_client_id`、`jd_client_secret`。通知版再加对应键：TG 是 `jd_tg_token`/`jd_tg_chat`，PushPlus 是 `jd_pushplus_token`/`jd_pushplus_channel`（渠道默认 qq），Webhook 是 `jd_webhook_url`。

两种方法都要：配置里开启「重写」和「MitM」，MitM 里生成 CA 证书并安装，再去 iOS「设置 → 通用 → 关于本机 → 证书信任设置」把 Quantumult X 证书的信任打开。开启圈 X 连接，打开京东 App 进「种豆得豆」页面逛一下（全参数要在种豆得豆里才能抓全），收到「✅ 京东 CK 已更新」通知后去面板确认 `JD_COOKIE` 更新时间。脚本更新不用管，规则里指向的是仓库最新版。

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
2. 30 分钟内打开京东 App，进「种豆得豆」页面逛一下。收到「✅ 京东 CK 已更新」后去面板确认 KDXG_UNIONID 有值，就是写好了。
3. 面板里确认 `KDXG_UNIONID` 有值，再建定时任务跑 JDOOOK 的 `jd_kdxg.py`。

多账号（重要，一个一个来，不要批量）：
- 缓存里同时只能放一个 unionId，它会写给接下来打开京东 App 的那个账号。所以必须一个账号走完两步，再换下一个。
1. 微信切到账号 A 对应的微信号，打开京东快递小哥抽奖页签到，收到「📦 unionId 已抓到」。
2. 京东 App 切到账号 A，打开进「种豆得豆」逛一下，确认通知里账号是 A，再去面板看 KDXG_UNIONID 已有 A 的值。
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

网页 CK 一天就失效的话，先排查：切换账号时点退出会作废上一个账号的 thor，两个账号要用两个浏览器各登一个、不要点退出。再部署保活脚本：把 `webck/jd_webck_keepalive.py` 放进呆呆面板建定时任务（脚本头已带 cron，每 6 小时一次），它带 `WEBJD_COOKIE` 访问京东网页触发滑动续期，服务端下发新 thor 时合并写回面板。写回需要在面板环境变量里另外填 `DAIDAI_URL`、`DAIDAI_APP_KEY`、`DAIDAI_APP_SECRET`（Open API 应用勾 envs）；不填则只保活不写回。保活能不能续上看日志：出现「刷新字段」含 thor 就是续上了；一直无刷新且仍一天失效，就是登录方式的问题，换扫码/密码登录试试。
