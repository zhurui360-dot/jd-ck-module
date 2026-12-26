# luci-app-jd-ck（京东 CK 路由器抓包）

路由器轻量 MITM 抓京东 CK：手机连家里 WiFi 打开京东 App，自动抓全参数上传呆呆/青龙面板。不用在手机上装 FlClash/小火箭。

> 本插件不单独开仓库，将来放入 [jd-ck-module](https://github.com/zhurui360-dot/jd-ck-module) 仓库的 `openwrt/` 目录（即 `openwrt/luci-app-jd-ck/`）。当前版本 0.0.001，**未在真机 OpenWrt 上验证**，见文末限制。

## 原理

- nftables 把局域网 TCP 443 重定向到本地 MITM 端口（默认 7893）。
- 核心程序（Go，约 9MB）嗅探 TLS SNI：**只解密 `api.m.jd.com` 和 `qiwei-front.jdl.com`**，其他域名原样透传，不影响上网。
- 京东 `api.m.jd.com` 无有效证书锁定（FlClash 安卓 MITM 已实测跑通），装 CA 证书即可解密。
- 资源占用：内存约 20–50MB，空闲 CPU 几乎为 0。

## 功能（与手机模块一致，不缩水）

- 全参数：pt_key、pt_pin、完整 User-Agent、uuid（转 32 位 hex）、x-api-eid-token、wg-sdk-token、明文 d_brand/d_model、osVersion、build、clientVersion、area、lng、lat；跨请求按 pt_pin 合并，token/定位有 body/URL/tttparams 兜底。进「种豆得豆」页才能抓全。
- 只传 UA 以 `jdapp;` 开头的京东 App 请求到 `JD_COOKIE`，微信小程序 CK 直接丢弃、不覆盖 App CK。
- pt_key 6 小时没变化不重复上传；20 秒并发锁；面板侧同账号去重（只留一条）、更新后自动启用。
- 快递小哥 unionId：微信抽奖页签到/参加请求抓 `unionId`（不取 shareUnionId），缓存 30 分钟，打开京东 App 后写入 `KDXG_UNIONID`（多账号合并一条，必须一个一个走完两步）。
- 通知 TG（官方 api.telegram.org）/ PushPlus / Webhook，格式 ✅已更新 / ♻️未变化（同账号 10 分钟最多一次）/ ❌失败。
- 面板二选一：呆呆（app_key/app_secret）或青龙（client_id/client_secret），应用需勾 envs 权限。
- LuCI 界面：启停、状态、CA 证书下载、面板/通知配置、账号列表（pt_pin 脱敏）、日志、检查更新/立即更新。
- 配置存 uci（`/etc/config/jd_ck`），密钥只存路由器本地、不进仓库；界面不回显密钥。

## 一键安装（路由器 SSH 执行）

```sh
wget -qO- https://gh-proxy.com/https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/openwrt/luci-app-jd-ck/install.sh | sh
```

install.sh 做：依赖检查（kmod-nft-nat、wget-ssl、ca-bundle）、架构检测（arm64/amd64/armv7/mipsle）、从仓库 `openwrt/` 拉文件安装、生成 CA、注册服务（enable）。已有 uci 配置不覆盖。

## 证书安装（必须）

LuCI → 服务 → 京东 CK → 下载 CA 证书，装到手机并开启信任：

- 安卓：设置 → 安全 → 加密与凭据 → 安装证书 → CA 证书。部分机型/新版安卓对用户 CA 信任有限制，如京东 App 断网请先停用插件排查。
- iPhone：下载描述文件后，设置 → 通用 → 关于本机 → 证书信任设置，开启完全信任。

然后在 LuCI 填面板地址和密钥，点启动。手机连该 WiFi，打开京东 App 进「种豆得豆」页触发抓取。

## 在线更新

LuCI 界面「检查更新」从 GitHub 仓库（gh-proxy 镜像，raw.githubusercontent 直连打不开时用镜像）拉 `VERSION` 比对；「立即更新」覆盖核心二进制、init、rpcd、界面和更新脚本，**保留 uci 配置和 `/etc/jd-ck`（CA/状态）**，更新后重启服务。镜像有几分钟缓存，刚发布立刻检查可能还是旧版。

## 编译核心（发布者）

```sh
cd src
GOOS=linux GOARCH=arm64  go build -trimpath -ldflags="-s -w" -o ../bin/jd-ck-arm64 .
GOOS=linux GOARCH=amd64  go build -trimpath -ldflags="-s -w" -o ../bin/jd-ck-amd64 .
GOOS=linux GOARCH=arm GOARM=7 go build -trimpath -ldflags="-s -w" -o ../bin/jd-ck-armv7 .
GOOS=linux GOARCH=mipsle GOMIPS=softfloat go build -trimpath -ldflags="-s -w" -o ../bin/jd-ck-mipsle .
```

二进制放仓库 `openwrt/luci-app-jd-ck/bin/`，install.sh/更新脚本按架构拉取。版本号改 `VERSION` 和 `src/main.go` 的 `version` 常量，保持一致。

## 目录

```
luci-app-jd-ck/
├── VERSION / Makefile / LICENSE / install.sh
├── src/                 Go 核心（main.go, uci.go, go.mod）
├── htdocs/.../view/jd_ck/overview.js   LuCI 界面
└── root/
    ├── etc/config/jd_ck        uci 配置
    ├── etc/init.d/jd_ck        procd 服务 + nftables 重定向
    ├── usr/bin/jd-ck-update.sh 在线更新
    ├── usr/libexec/rpcd/luci.jd_ck
    ├── usr/share/luci/menu.d/ + rpcd/acl.d/
    └── www/cgi-bin/jd-ck-ca    CA 证书下载
```

## 限制（未真机验证，明说）

- **未在真机 OpenWrt 上安装验证**：nftables 重定向、LuCI 界面、rpcd、证书下载均按 mihomo-lite 插件结构写，需真机试装反馈。
- 面板 API 按青龙 Open API 形态实现（`/open/auth/token`、`/open/envs`），呆呆面板是否完全同形**未实测**；对不上时改 `src/main.go` 的 panelToken/panelUpsert。
- 只处理 TCP 443 的 HTTP/1.1；京东 App 若走 HTTP/2/QUIC(UDP)，本版抓不到（MITM 协商 http/1.1，App 一般会回落，未实测）。
- 透明代理把局域网全部 443 送进核心做 SNI 嗅探，非目标域名透传；极端情况下（无 SNI 的连接）会断开该连接。
- 安卓新版对用户 CA 的信任限制可能导致部分机型抓不到；iPhone 小火箭版此前也未确认跑通，iOS 信任设置务必开全。
- unionId 多账号缓存会被后一个覆盖，必须一个一个走完两步（与手机模块相同）。
