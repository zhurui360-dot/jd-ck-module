# 京东网页 CK 浏览器脚本

读取 www.jd.com 登录 Cookie（含 thor），同步到面板 `WEBJD_COOKIE`，只给网页签到中心用。账号名用 pin、没有就用 _pst，多账号各一条，不认手机端 pt_key。

## 安装

1. 手机浏览器装油猴：安卓用 Kiwi Browser 或狐猴浏览器装 Tampermonkey 扩展，iPhone 用 Safari 的 Userscripts 扩展。
2. Tampermonkey 设置里配置模式改「高级」，「允许脚本访问 Cookie」改成「全部」，不然读不到 HttpOnly 的 thor。
3. 安装脚本：https://raw.githubusercontent.com/zhurui360-dot/jd-ck-module/main/webck/jd_webck.user.js
3. 打开 www.jd.com 登录京东，页面右下角点「同步网页CK」。
4. 第一次会依次问面板类型（daidai/qinglong）、面板地址、app_key/client_id、app_secret/client_secret，填完记住，下次不用再填。密钥只存在浏览器本地。
5. 提示「✅ 网页 CK 已同步」后去面板确认 `WEBJD_COOKIE`。

thor 是 HttpOnly Cookie，普通网页脚本读不到，所以必须用油猴的 GM_cookie 权限读，书签脚本不行。

网页 CK 更新通知标题为「🌐 京东网页 CK 已同步」，与 App 全参数的「✅ 京东 CK 已更新」区分；同一账号 10 分钟内最多一次，同步本身不受影响。
