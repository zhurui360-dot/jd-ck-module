include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-jd-ck
PKG_VERSION:=0.0.001
PKG_RELEASE:=1
PKG_LICENSE:=MIT
PKG_MAINTAINER:=RaymondBuilds

LUCI_TITLE:=LuCI support for JD CK capture (lightweight MITM)
LUCI_DEPENDS:=+kmod-nft-nat +ca-bundle
LUCI_PKGARCH:=all

include $(TOPDIR)/feeds/luci/luci.mk

# The Go core binary (jd-ck) is built separately, see README:
#   cd src && GOOS=linux GOARCH=arm64 go build -trimpath -ldflags="-s -w" -o ../root/usr/bin/jd-ck .
# call BuildPackage - OpenWrt buildroot signature
$(eval $(call BuildPackage,luci-app-jd-ck))
