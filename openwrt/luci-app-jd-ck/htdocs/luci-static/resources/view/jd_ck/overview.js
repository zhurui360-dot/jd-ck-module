'use strict';
'require view';
'require rpc';
'require ui';
'require dom';

var callStatus = rpc.declare({ object: 'luci.jd_ck', method: 'status' });
var callLog = rpc.declare({ object: 'luci.jd_ck', method: 'get_log' });
var callAccounts = rpc.declare({ object: 'luci.jd_ck', method: 'accounts' });
var callService = rpc.declare({ object: 'luci.jd_ck', method: 'service', params: ['action'] });
var callSave = rpc.declare({ object: 'luci.jd_ck', method: 'save_settings',
	params: ['panel','panel_url','app_key','app_secret','tg_token','tg_chat',
		'pushplus_token','pushplus_channel','webhook_url','listen_port','enabled'] });
var callCheck = rpc.declare({ object: 'luci.jd_ck', method: 'check_update' });
var callUpdate = rpc.declare({ object: 'luci.jd_ck', method: 'do_update' });

function field(label, input, hint) {
	return E('div', { 'class': 'cbi-value' }, [
		E('label', { 'class': 'cbi-value-title' }, label),
		E('div', { 'class': 'cbi-value-field' }, [input,
			hint ? E('div', { 'class': 'cbi-value-description' }, hint) : ''])
	]);
}
function text(id, val, ph) {
	return E('input', { 'id': id, 'class': 'cbi-input-text', 'value': val || '', 'placeholder': ph || '' });
}
function secret(id, isSet) {
	return E('input', { 'id': id, 'class': 'cbi-input-text', 'type': 'password',
		'placeholder': isSet ? '已设置，留空不改' : '未设置' });
}
function val(id) { var e = document.getElementById(id); return e ? e.value : ''; }

return view.extend({
	load: function() {
		return Promise.all([callStatus(), callAccounts(), callLog()]);
	},
	render: function(data) {
		var st = data[0] || {}, acc = [], log = (data[2] || {}).content || '';
		try { acc = JSON.parse((data[1] || {}).content || '[]'); } catch (e) {}
		var panelSel = E('select', { 'id': 'panel', 'class': 'cbi-input-select' }, [
			E('option', { 'value': 'daidai', 'selected': st.panel !== 'qinglong' ? '' : null }, '呆呆面板'),
			E('option', { 'value': 'qinglong', 'selected': st.panel === 'qinglong' ? '' : null }, '青龙面板')
		]);
		var rows = acc.map(function(a) {
			return E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td' }, a.pin),
				E('td', { 'class': 'td' }, String(a.fields)),
				E('td', { 'class': 'td' }, a.updated_at ? new Date(a.updated_at * 1000).toLocaleString() : '-')
			]);
		});
		return E('div', {}, [
			E('h2', {}, '京东 CK（路由器抓包）'),
			E('div', { 'class': 'cbi-section' }, [
				E('p', {}, '状态：' + (st.running ? '运行中 (PID ' + st.pid + ')' : '未运行') +
					'　版本：' + (st.version || '-') +
					'　CA 证书：' + (st.ca_ready ? '已生成' : '未生成')),
				E('p', {}, '只解密 api.m.jd.com 和 qiwei-front.jdl.com，其他流量直通。' +
					'手机需安装 CA 证书并开启信任，连家里 WiFi 打开京东 App（进「种豆得豆」页抓全参数）自动上传。'),
				E('p', {}, [
					E('a', { 'href': '/cgi-bin/jd-ck-ca', 'class': 'btn cbi-button' }, '下载 CA 证书'),
					' ',
					E('button', { 'class': 'btn cbi-button cbi-button-apply', 'click': function() {
						callService('start').then(function(r) { ui.addNotification(null, E('p', {}, r.message || '已启动')); location.reload(); });
					} }, '启动'),
					' ',
					E('button', { 'class': 'btn cbi-button cbi-button-reset', 'click': function() {
						callService('stop').then(function(r) { ui.addNotification(null, E('p', {}, r.message || '已停止')); location.reload(); });
					} }, '停止'),
					' ',
					E('button', { 'class': 'btn cbi-button', 'click': function() {
						callService('restart').then(function(r) { ui.addNotification(null, E('p', {}, r.message || '已重启')); });
					} }, '重启')
				]),
				E('p', {}, '证书安装：安卓 设置→安全→加密与凭据→安装证书→CA 证书；iPhone 下载描述文件后到 设置→通用→关于本机→证书信任设置 开启信任。')
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, '面板与通知'),
				field('面板', panelSel, '呆呆和青龙二选一，不要同时开'),
				field('面板地址', text('panel_url', st.panel_url, 'http://面板IP:5700')),
				field('app_key / client_id', text('app_key', st.app_key)),
				field('app_secret / client_secret', secret('app_secret', st.app_secret_set)),
				field('TG Token', secret('tg_token', st.tg_token_set)),
				field('TG Chat ID', text('tg_chat', st.tg_chat)),
				field('PushPlus Token', secret('pushplus_token', st.pushplus_token_set)),
				field('PushPlus 渠道', text('pushplus_channel', st.pushplus_channel, '如 qq')),
				field('Webhook URL', text('webhook_url', st.webhook_url)),
				field('监听端口', text('listen_port', st.listen_port || '7893')),
				E('div', { 'class': 'cbi-page-actions' }, [
					E('button', { 'class': 'btn cbi-button cbi-button-apply', 'click': function() {
						callSave(val('panel'), val('panel_url'), val('app_key'), val('app_secret'),
							val('tg_token'), val('tg_chat'), val('pushplus_token'),
							val('pushplus_channel'), val('webhook_url'), val('listen_port'),
							st.enabled ? 1 : 0)
							.then(function(r) { ui.addNotification(null, E('p', {}, r.message || '已保存')); });
					} }, '保存设置')
				])
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, '在线更新'),
				E('p', { 'id': 'update-info' }, '当前版本 ' + (st.version || '-')),
				E('button', { 'class': 'btn cbi-button', 'click': function() {
					callCheck().then(function(r) {
						document.getElementById('update-info').textContent = r.content || '';
					});
				} }, '检查更新'),
				' ',
				E('button', { 'class': 'btn cbi-button cbi-button-apply', 'click': function() {
					ui.addNotification(null, E('p', {}, '正在更新，保留配置…'));
					callUpdate().then(function(r) {
						ui.addNotification(null, E('p', {}, r.message || r.error || '完成'));
						setTimeout(function() { location.reload(); }, 1500);
					});
				} }, '立即更新')
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, '账号（脱敏）'),
				E('table', { 'class': 'table' }, [
					E('tr', { 'class': 'tr table-titles' }, [
						E('th', { 'class': 'th' }, 'pt_pin'), E('th', { 'class': 'th' }, '字段数'),
						E('th', { 'class': 'th' }, '最近抓取')])
				].concat(rows.length ? rows : [E('tr', { 'class': 'tr' }, [
					E('td', { 'class': 'td', 'colspan': '3' }, '暂无账号')])]))
			]),
			E('div', { 'class': 'cbi-section' }, [
				E('h3', {}, '日志'),
				E('pre', { 'style': 'white-space:pre-wrap;max-height:300px;overflow:auto' }, log || '（空）')
			])
		]);
	},
	handleSaveApply: null,
	handleSave: null,
	handleReset: null
});
