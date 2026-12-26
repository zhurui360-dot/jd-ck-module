#!/bin/sh
# One-click install for luci-app-jd-ck on OpenWrt.
# Usage: wget -qO- https://gh-proxy.com/https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/openwrt/luci-app-jd-ck/install.sh | sh
set -e
MIRROR="https://gh-proxy.com/https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/openwrt/luci-app-jd-ck"

echo "== jd-ck install =="
# Dependency check
command -v nft >/dev/null 2>&1 || { echo "installing kmod-nft-nat..."; opkg update && opkg install kmod-nft-nat; }
command -v wget >/dev/null 2>&1 || command -v curl >/dev/null 2>&1 || { opkg update && opkg install wget-ssl; }
[ -f /etc/ssl/certs/ca-certificates.crt ] || { opkg update && opkg install ca-bundle; }

# Arch detection
ARCH=$(uname -m)
case "$ARCH" in
	aarch64) BIN="jd-ck-arm64" ;;
	x86_64)  BIN="jd-ck-amd64" ;;
	armv7*)  BIN="jd-ck-armv7" ;;
	mips*)   BIN="jd-ck-mipsle" ;;
	*) echo "unsupported arch: $ARCH"; exit 1 ;;
esac
echo "arch=$ARCH bin=$BIN"

fetch() { wget -qO "$2" "$MIRROR/$1" || curl -fsSL -o "$2" "$MIRROR/$1"; }
b64d() { if command -v base64 >/dev/null 2>&1; then base64 -d "$1"; else openssl base64 -d -in "$1"; fi; }
mkdir -p /usr/share/jd-ck /etc/jd-ck /www/luci-static/resources/view/jd_ck \
	/usr/share/luci/menu.d /usr/share/rpcd/acl.d /www/cgi-bin
fetch "bin/$BIN.gz.b64" /tmp/jd-ck.gz.b64 && b64d /tmp/jd-ck.gz.b64 | gunzip > /usr/bin/jd-ck && rm -f /tmp/jd-ck.gz.b64
[ -s /usr/bin/jd-ck ] || { echo "binary decode failed (0 bytes), abort"; exit 1; }
chmod +x /usr/bin/jd-ck
fetch "root/etc/init.d/jd_ck" /etc/init.d/jd_ck && chmod +x /etc/init.d/jd_ck
fetch "root/usr/libexec/rpcd/luci.jd_ck" /usr/libexec/rpcd/luci.jd_ck && chmod +x /usr/libexec/rpcd/luci.jd_ck
fetch "root/usr/bin/jd-ck-update.sh" /usr/bin/jd-ck-update.sh && chmod +x /usr/bin/jd-ck-update.sh
fetch "root/www/cgi-bin/jd-ck-ca" /www/cgi-bin/jd-ck-ca && chmod +x /www/cgi-bin/jd-ck-ca
fetch "htdocs/luci-static/resources/view/jd_ck/overview.js" /www/luci-static/resources/view/jd_ck/overview.js
fetch "root/usr/share/luci/menu.d/luci-app-jd-ck.json" /usr/share/luci/menu.d/luci-app-jd-ck.json
fetch "root/usr/share/rpcd/acl.d/luci-app-jd-ck.json" /usr/share/rpcd/acl.d/luci-app-jd-ck.json
fetch "VERSION" /usr/share/jd-ck/VERSION
# Preserve existing uci config.
if [ ! -f /etc/config/jd_ck ]; then
	fetch "root/etc/config/jd_ck" /etc/config/jd_ck
fi
/usr/bin/jd-ck genca || true
/etc/init.d/jd_ck enable
/etc/init.d/rpcd restart 2>/dev/null || true
echo "installed $(cat /usr/share/jd-ck/VERSION). Open LuCI -> Services -> 京东 CK,"
echo "download CA cert, install on phone and trust it, fill panel settings, then enable."
