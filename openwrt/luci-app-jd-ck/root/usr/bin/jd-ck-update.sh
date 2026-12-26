#!/bin/sh
# jd-ck online update: pull latest files from jd-ck-module repo openwrt/
# via gh-proxy mirror (raw.githubusercontent.com is unreachable for zhu).
# Preserves uci config (/etc/config/jd_ck) and data dir (CA/state).
set -e
MIRROR="https://gh-proxy.com/https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/openwrt/luci-app-jd-ck"
ARCH=$(uname -m)
case "$ARCH" in
	aarch64) BIN="jd-ck-arm64" ;;
	x86_64)  BIN="jd-ck-amd64" ;;
	armv7*)  BIN="jd-ck-armv7" ;;
	mips*)   BIN="jd-ck-mipsle" ;;
	*) echo "unsupported arch: $ARCH"; exit 1 ;;
esac
fetch() { wget -qO "$2" "$MIRROR/$1" || curl -fsSL -o "$2" "$MIRROR/$1"; }
b64d() { if command -v base64 >/dev/null 2>&1; then base64 -d "$1"; else openssl base64 -d -in "$1"; fi; }

cmd="$1"
if [ "$cmd" = "check" ]; then
	remote=$(wget -qO- "$MIRROR/VERSION" 2>/dev/null || curl -fsSL "$MIRROR/VERSION")
	local_v=$(cat /usr/share/jd-ck/VERSION 2>/dev/null || echo "0.0.000")
	echo "local=$local_v remote=$remote"
	[ "$remote" != "$local_v" ] && echo "update_available=1" || echo "update_available=0"
	exit 0
fi

# do update
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
fetch "bin/$BIN.gz.b64" "$TMP/jd-ck.gz.b64" && b64d "$TMP/jd-ck.gz.b64" | gunzip > "$TMP/jd-ck"
[ -s "$TMP/jd-ck" ] || { echo "binary decode failed (0 bytes), abort"; exit 1; }
fetch "root/etc/init.d/jd_ck" "$TMP/jd_ck.init"
fetch "root/usr/libexec/rpcd/luci.jd_ck" "$TMP/luci.jd_ck"
fetch "root/usr/bin/jd-ck-update.sh" "$TMP/jd-ck-update.sh"
fetch "htdocs/luci-static/resources/view/jd_ck/overview.js" "$TMP/overview.js"
fetch "VERSION" "$TMP/VERSION"
[ -s "$TMP/jd-ck" ] || { echo "download failed"; exit 1; }
mkdir -p /usr/share/jd-ck /www/luci-static/resources/view/jd_ck
cp "$TMP/jd-ck" /usr/bin/jd-ck && chmod +x /usr/bin/jd-ck
cp "$TMP/jd_ck.init" /etc/init.d/jd_ck && chmod +x /etc/init.d/jd_ck
cp "$TMP/luci.jd_ck" /usr/libexec/rpcd/luci.jd_ck && chmod +x /usr/libexec/rpcd/luci.jd_ck
cp "$TMP/jd-ck-update.sh" /usr/bin/jd-ck-update.sh && chmod +x /usr/bin/jd-ck-update.sh
cp "$TMP/overview.js" /www/luci-static/resources/view/jd_ck/overview.js
cp "$TMP/VERSION" /usr/share/jd-ck/VERSION
# uci config and /etc/jd-ck (CA/state) untouched.
/etc/init.d/rpcd restart 2>/dev/null || true
/etc/init.d/jd_ck restart 2>/dev/null || true
echo "updated to $(cat /usr/share/jd-ck/VERSION)"
