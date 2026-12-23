# 京东 CK 上传模块（FlClash）

打开京东 App 时自动抓取全参数（pt_key / pt_pin / User-Agent / uuid / x-api-eid-token / wg-sdk-token / d_brand / d_model / osVersion / build / clientVersion / area / lng / lat），上传到呆呆面板或青龙面板的 `JD_COOKIE` 环境变量，适用于 JDOOOK 等需要全参数的脚本库。

功能：

- 同账号只保留一条，自动去重清理
- 更新后自动启用，禁用状态也会恢复启用
- CK 没变化不重复上传
- 通知格式为「京东参数获取成功，已上传」/「京东参数重复，未上传」/「京东参数上传失败」，正文带账号和参数状态

## 订阅地址（FlClash 模块导入）

呆呆面板：

- 京东CK上传呆呆面板（TG版）
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/jd_daidai_tg.sgmodule`
- 京东CK上传呆呆面板（PushPlus版）
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/jd_daidai_pushplus.sgmodule`

青龙面板：

- 京东CK上传青龙面板（TG版）
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/jd_qinglong_tg.sgmodule`
- 京东CK上传青龙面板（PushPlus版）
  `https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/jd_qinglong_pushplus.sgmodule`

四个版本选一个导入即可，不要同时启用多个。

## 使用说明

1. FlClash 更新到带 MITM 功能的版本（v0.9.6+）。
2. 工具 → MITM → 证书：生成 CA 证书并安装；安卓需 root 把 CA 移入系统证书存储（Magisk 证书模块），京东 App 才会信任。
3. MITM 主机名只填 `api.m.jd.com`；选项建议：阻止 QUIC 开、HTTP/2 开、跳过服务器证书验证关。
4. 工具 → MITM → 模块：粘贴上面的订阅地址导入，启用模块，出口选 DIRECT。
5. 打开模块设置填写（只保存在手机本地，不要把密钥发给任何人）：

   呆呆面板版：

   | 设置项 | 说明 |
   |---|---|
   | panel_url | 呆呆面板地址，如 http://1.2.3.4:5700 |
   | app_key | 呆呆 Open API 应用的 app_key（勾选 envs 权限） |
   | app_secret | 呆呆 Open API 应用的 app_secret |

   青龙面板版：

   | 设置项 | 说明 |
   |---|---|
   | ql_url | 青龙面板地址，如 http://1.2.3.4:5700 |
   | client_id | 青龙应用的 client_id（系统设置 → 应用设置，勾选 envs 权限） |
   | client_secret | 青龙应用的 client_secret |

   通知（二选一版本对应填写）：

   | 设置项 | 说明 |
   |---|---|
   | tg_token | Telegram Bot Token（@BotFather 创建） |
   | tg_chat | Telegram chat_id，先给机器人发一条消息再获取 |
   | pushplus_token | PushPlus token |
   | pushplus_channel | PushPlus 渠道，自己选：qq（QQ 机器人）/ wechat（微信公众号）/ clawbot（微信 ClawBot，需先在 PushPlus 个人中心扫码绑定并主动发一条消息激活；每推送 10 条或每 24 小时需再主动对话一次）/ cp（企业微信）/ mail（邮箱）/ sms（短信）/ webhook，默认 qq |

6. 开启 FlClash 连接和 MITM，打开京东 App「我的」页面，收到「京东参数获取成功，已上传」通知即上传完成，去面板确认 `JD_COOKIE` 更新时间。
7. 以后脚本更新：在 FlClash 模块详情里点更新即可，设置不会丢失。

## 说明

- 密钥只填在手机模块设置里，仓库脚本不含任何密钥。
- PushPlus 的 QQ 机器人渠道只显示通知标题，点详情看正文，所以标题已带成功/重复/失败和账号。
- CK 重复时也会发「重复 账号」通知，频繁打开京东会刷屏，属正常现象。

## iOS 支持

模块是 Surge 格式，iOS 上 Shadowrocket（小火箭）、Surge、Loon 可导入使用（Quantumult X 的脚本 API 不同，不直接兼容）。步骤：导入模块订阅地址 → 在模块设置里填面板和通知信息 → 生成并安装 CA 证书，在 iOS「设置 → 通用 → 关于本机 → 证书信任设置」打开信任 → 当前配置开启 HTTPS 解密，MITM 主机名包含 api.m.jd.com → 打开京东 App 测试。

## Quantumult X

脚本本身已兼容 Quantumult X（$task / $prefs / $notify），用 QX 重写引用文件导入，四个版本选一个：

- 京东CK上传呆呆面板（TG版）：`https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/jd_daidai_tg_qx.conf`
- 京东CK上传呆呆面板（PushPlus版）：`https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/jd_daidai_pushplus_qx.conf`
- 京东CK上传青龙面板（TG版）：`https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/jd_qinglong_tg_qx.conf`
- 京东CK上传青龙面板（PushPlus版）：`https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/jd_qinglong_pushplus_qx.conf`

QX 没有模块设置界面，配置写在 BoxJS（或 $prefs）里，键名：

| 键名 | 说明 |
|---|---|
| jd_panel_url / jd_ql_url | 呆呆 / 青龙面板地址 |
| jd_app_key / jd_client_id | 呆呆 app_key / 青龙 client_id |
| jd_app_secret / jd_client_secret | 呆呆 app_secret / 青龙 client_secret |
| jd_tg_token、jd_tg_chat | TG 版通知 |
| jd_pushplus_token、jd_pushplus_channel | PushPlus 版通知，channel 默认 qq |

导入后开启重写和 MitM，安装并信任 CA 证书，打开京东 App 测试。

注：TG / PushPlus 推送通知只在 FlClash 上发送；iOS 客户端（小火箭 / Surge / Loon / Quantumult X）不推送，只保留本地通知，通知配置可不填。

## 按客户端选版本

- FlClash（带 TG / PushPlus 推送通知）：用上面的四个 .sgmodule 订阅地址。
- iOS 小火箭 / Surge / Loon（无推送，只有本地通知，设置里只有面板三项）：
  - 京东CK上传呆呆面板（iOS版）：`https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/jd_daidai_ios.sgmodule`
  - 京东CK上传青龙面板（iOS版）：`https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/jd_qinglong_ios.sgmodule`
- Quantumult X（无推送，只有本地通知，面板配置写 BoxJS）：
  - 京东CK上传呆呆面板（Quantumult X版）：`https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/jd_daidai_qx.conf`
  - 京东CK上传青龙面板（Quantumult X版）：`https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/jd_qinglong_qx.conf`
