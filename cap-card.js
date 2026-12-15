/* cap-card.js — كارنيه كابتن طيّار
   - كود ثابت لكل حساب: TYR-CAP-XXXXXXXX (مشتق من رقم الحساب، مش بيتغيّر أبداً)
   - QR بيرسم هنا في المتصفح من vendor/qrcode.js — مفيش أي خدمة صور خارجية
   - الـ QR بيفتح صفحة الكابتن العامة c.html?c=CODE
   - تصدير الكارنيه صورة PNG + مشاركة + طباعة
   بيتستخدم في: onboard.js (شاشة التسجيل)، index.html (تاب الكابتن)، c.html (الصفحة العامة) */
(function () {
 'use strict';
 var BASE = 'https://tayarbanha.pages.dev';
 var PFX = 'TYR-CAP-';

 function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
   return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
 }
 function code(uid) {
  var h = String(uid || '').replace(/[^0-9a-fA-F]/g, '').toUpperCase();
  return PFX + (h.slice(0, 8) || '00000000');
 }
 function url(c) { return BASE + '/c.html?c=' + encodeURIComponent(String(c || '')); }
 function fmtPhone(p) {
  var d = String(p || '').replace(/\D/g, '');
  if (d.length === 11) return d.slice(0, 4) + ' ' + d.slice(4, 7) + ' ' + d.slice(7);
  return d;
 }
 function matrix(text) {
  try {
   if (typeof qrcode !== 'function') return null;
   var q = qrcode(0, 'M');
   q.addData(String(text || ''), 'Byte');
   q.make();
   var n = q.getModuleCount(), rows = [], r, c;
   for (r = 0; r < n; r++) { var row = []; for (c = 0; c < n; c++) row.push(q.isDark(r, c) ? 1 : 0); rows.push(row); }
   return rows;
  } catch (e) { return null; }
 }
 function qrSVG(text, px) {
  var m = matrix(text);
  if (!m) return '';
  var n = m.length, d = '', r, c;
  for (r = 0; r < n; r++) for (c = 0; c < n; c++) if (m[r][c]) d += 'M' + c + ' ' + r + 'h1v1h-1z';
  return '<svg viewBox="0 0 ' + n + ' ' + n + '" width="' + px + '" height="' + px + '" shape-rendering="crispEdges" role="img" aria-label="كود الكارنيه">' +
   '<rect width="' + n + '" height="' + n + '" fill="#ffffff"/><path d="' + d + '" fill="#0b0e12"/></svg>';
 }

 var CSS = [
  '.cc-card{--cc-bg:#141922;--cc-tx:#fff;--cc-mu:#a7a19a;--cc-br:rgba(255,255,255,.14);',
  'position:relative;border-radius:18px;overflow:hidden;background:var(--cc-bg);border:1px solid var(--cc-br);',
  'box-shadow:0 16px 40px rgba(0,0,0,.28);font-family:Tajawal,"Segoe UI",Tahoma,sans-serif;direction:rtl;text-align:right}',
  '.cc-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;background:#ff6b1a;color:#fff}',
  '.cc-head b{font-size:14px;font-weight:800}',
  '.cc-code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;letter-spacing:.06em;direction:ltr;opacity:.95}',
  '.cc-body{padding:18px 16px 16px}',
  '.cc-nm{font-size:26px;font-weight:800;line-height:1.25;color:var(--cc-tx);word-break:break-word}',
  '.cc-sub{font-size:13px;color:var(--cc-mu);margin-top:5px}',
  '.cc-foot{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-top:18px}',
  '.cc-qrw{background:#fff;border-radius:10px;padding:6px;line-height:0}',
  '.cc-ph{font-weight:800;font-size:17px;color:var(--cc-tx);letter-spacing:.03em;direction:ltr;unicode-bidi:embed}',
  'html[data-theme="light"] .cc-card{--cc-bg:#fff;--cc-tx:#14181f;--cc-mu:#6f6a60;--cc-br:rgba(0,0,0,.12);box-shadow:0 12px 30px rgba(0,0,0,.10)}'
 ].join('');

 function style() {
  if (document.getElementById('cc-css')) return;
  var st = document.createElement('style');
  st.id = 'cc-css'; st.textContent = CSS;
  document.head.appendChild(st);
 }

 function html(d) {
  d = d || {};
  var c = d.code || code(d.uid);
  var nm = d.name || 'كابتن طيّار';
  var sub = 'كابتن طيّار' + (d.city ? ' · ' + d.city : '');
  return '<div class="cc-card">' +
   '<div class="cc-head"><b>كارنيه كابتن طيّار</b><span class="cc-code">' + esc(c) + '</span></div>' +
   '<div class="cc-body">' +
   '<div class="cc-nm">' + esc(nm) + '</div>' +
   '<div class="cc-sub">' + esc(sub) + '</div>' +
   '<div class="cc-foot"><span class="cc-ph">' + esc(fmtPhone(d.phone)) + '</span>' +
   '<span class="cc-qrw">' + qrSVG(url(c), 92) + '</span></div>' +
   '</div></div>';
 }

 function paint(el, d) {
  if (!el) return;
  style();
  el.innerHTML = html(d);
 }

 /* ---------- تصدير صورة ---------- */
 function draw(d, scale) {
  var c = d.code || code(d.uid);
  var W = 360, H = 214, s = scale || 3;
  var cv = document.createElement('canvas');
  cv.width = W * s; cv.height = H * s;
  var x = cv.getContext('2d');
  x.scale(s, s);
  var light = false;
  try { light = document.documentElement.getAttribute('data-theme') === 'light'; } catch (e) {}
  var bg = light ? '#ffffff' : '#141922';
  var tx = light ? '#14181f' : '#ffffff';
  var mu = light ? '#6f6a60' : '#a7a19a';

  function rr(px, py, w, h, r) {
   x.beginPath();
   x.moveTo(px + r, py); x.arcTo(px + w, py, px + w, py + h, r); x.arcTo(px + w, py + h, px, py + h, r);
   x.arcTo(px, py + h, px, py, r); x.arcTo(px, py, px + w, py, r); x.closePath();
  }
  rr(0, 0, W, H, 18); x.fillStyle = bg; x.fill();
  x.save(); rr(0, 0, W, H, 18); x.clip();
  x.fillStyle = '#ff6b1a'; x.fillRect(0, 0, W, 42);
  x.fillStyle = '#fff';
  x.font = '800 14px Tajawal, "Segoe UI", Tahoma, sans-serif';
  x.textAlign = 'right'; x.textBaseline = 'middle';
  x.fillText('كارنيه كابتن طيّار', W - 16, 22);
  x.font = '600 11px ui-monospace, Menlo, monospace';
  x.textAlign = 'left';
  x.fillText(c, 16, 22);
  x.restore();

  x.textAlign = 'right'; x.textBaseline = 'alphabetic';
  x.fillStyle = tx;
  var nm = String(d.name || 'كابتن طيّار');
  var f = 25;
  do { x.font = '800 ' + f + 'px Tajawal, "Segoe UI", Tahoma, sans-serif'; f -= 1; }
  while (x.measureText(nm).width > W - 32 && f > 14);
  x.fillText(nm, W - 16, 84);
  x.fillStyle = mu;
  x.font = '600 12.5px Tajawal, "Segoe UI", Tahoma, sans-serif';
  x.fillText('كابتن طيّار' + (d.city ? ' · ' + d.city : ''), W - 16, 104);

  var qm = matrix(url(c));
  var qs = 84, pad = 6, qx = 16, qy = H - qs - 16;
  if (qm) {
   x.fillStyle = '#fff'; rr(qx, qy, qs + pad * 2, qs + pad * 2, 10); x.fill();
   var n = qm.length, cell = qs / n;
   x.fillStyle = '#0b0e12';
   for (var r = 0; r < n; r++) for (var cc2 = 0; cc2 < n; cc2++) if (qm[r][cc2]) x.fillRect(qx + pad + cc2 * cell, qy + pad + r * cell, cell + .35, cell + .35);
  }
  x.fillStyle = tx;
  x.font = '800 16px Tajawal, "Segoe UI", Tahoma, sans-serif';
  x.textAlign = 'right';
  x.fillText(fmtPhone(d.phone), W - 16, H - 30);
  return cv;
 }

 function toBlob(cv) {
  return new Promise(function (res) {
   if (cv.toBlob) cv.toBlob(function (b) { res(b); }, 'image/png');
   else res(null);
  });
 }
 function fileName(d) { return 'tayar-card-' + String(d.code || code(d.uid)).replace(/[^A-Za-z0-9-]/g, '') + '.png'; }

 /* ---------- رسائل للمستخدم (مفيش زرار بيسكت) ---------- */
 function msg(t, err) {
  try {
   var d = document.getElementById('cc-msg');
   if (!d) {
    d = document.createElement('div');
    d.id = 'cc-msg';
    d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:22px;z-index:2147483000;background:#1b1f27;color:#fff;' +
     'padding:13px 16px;border-radius:14px;font:700 14px Tajawal,system-ui,-apple-system,sans-serif;text-align:center;' +
     'box-shadow:0 10px 30px rgba(0,0,0,.4);direction:rtl;line-height:1.7;transition:opacity .25s';
    document.body.appendChild(d);
   }
   d.textContent = String(t || '');
   d.style.background = err ? '#b3261e' : '#1b1f27';
   d.style.opacity = '1';
   clearTimeout(d._t);
   d._t = setTimeout(function () {
    d.style.opacity = '0';
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 320);
   }, err ? 5200 : 2800);
  } catch (e) {}
 }

 /* ---------- جسر أندرويد (حفظ / مشاركة / طباعة) ---------- */
 var CBS = {}, SEQ = 0;
 window.TayarNativeCB = function (id, res) {
  var f = CBS[id];
  if (f) { delete CBS[id]; try { f(String(res == null ? '' : res)); } catch (e) {} }
 };
 function bridge() {
  try {
   var t = window.TayarNative;
   if (t && typeof t.saveImage === 'function') return t;
  } catch (e) {}
  return null;
 }
 function nativeish() {
  try {
   if (window.TayarNative) return true;
   if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) return true;
  } catch (e) {}
  return false;
 }
 function dataUrl(cv) {
  try { return cv.toDataURL('image/png'); } catch (e) { return ''; }
 }
 function native(method, data) {
  var t = bridge();
  if (!t || typeof t[method] !== 'function') return Promise.resolve('no_bridge');
  if (!data) return Promise.resolve('err:decode');
  return new Promise(function (res) {
   var id = 'c' + (++SEQ);
   var done = false;
   CBS[id] = function (r) { if (done) return; done = true; res(r); };
   setTimeout(function () {
    if (CBS[id] && !done) { delete CBS[id]; done = true; res('timeout'); }
   }, 9000);
   try { t[method](data, id); } catch (e) { delete CBS[id]; done = true; res('throw'); }
  });
 }
 function needUpdate() {
  msg('الحفظ والمشاركة والطباعة جوه التطبيق محتاجين نسخة طيّار الجديدة — نزّلها من شريط التحديث.', true);
  return false;
 }

 function save(d) {
  var cv = draw(d, 3);
  if (bridge()) {
   return native('saveImage', dataUrl(cv)).then(function (r) {
    if (r === 'ok') { msg('الكارنيه اتحفظ في الصور · Pictures/Tayar'); return true; }
    if (r === 'err:save') { msg('مش قادر أحفظ على الجهاز ده. جرّب «مشاركة» وابعت الصورة لنفسك.', true); return false; }
    if (r === 'timeout' || r === 'throw' || r === 'no_bridge') return needUpdate();
    msg('الحفظ ماشتغلش (' + r + ').', true);
    return false;
   });
  }
  if (nativeish()) return Promise.resolve(needUpdate());
  return toBlob(cv).then(function (b) {
   if (!b) { msg('مش قادر أطلع صورة الكارنيه', true); return false; }
   var u = URL.createObjectURL(b), a = document.createElement('a');
   a.href = u; a.download = fileName(d);
   document.body.appendChild(a); a.click(); a.remove();
   setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
   msg('نزّلنا صورة الكارنيه');
   return true;
  });
 }

 function share(d) {
  var cv = draw(d, 3);
  if (bridge()) {
   return native('shareImage', dataUrl(cv)).then(function (r) {
    if (r === 'ok') { msg('اختار التطبيق اللي هتبعت عليه الكارنيه'); return true; }
    if (r === 'err:save') { msg('مش قادر أجهّز الصورة للمشاركة على الجهاز ده.', true); return false; }
    if (r === 'timeout' || r === 'throw' || r === 'no_bridge') return needUpdate();
    msg('المشاركة ماشتغلتش (' + r + ').', true);
    return false;
   });
  }
  if (nativeish()) return Promise.resolve(needUpdate());
  return toBlob(cv).then(function (b) {
   if (!b) { msg('مش قادر أطلع صورة الكارنيه', true); return false; }
   var f = null;
   try { f = new File([b], fileName(d), { type: 'image/png' }); } catch (e) { f = null; }
   if (f && navigator.canShare && navigator.canShare({ files: [f] })) {
    return navigator.share({ files: [f], title: 'كارنيه كابتن طيّار', text: 'كارنيه كابتن طيّار — ' + (d.name || '') })
     .then(function () { return true; }, function (e) {
      if (e && e.name === 'AbortError') return false;
      msg('المشاركة ماشتغلتش — هنزّل الصورة', true);
      return save(d);
     });
   }
   msg('المتصفح ده مش بيدعم المشاركة — هنزّل الصورة');
   return save(d);
  });
 }

 function print(d) {
  var cv = draw(d, 3);
  if (bridge()) {
   return native('printImage', dataUrl(cv)).then(function (r) {
    if (r === 'ok') { msg('اتفتحت شاشة الطباعة'); return true; }
    if (r === 'timeout' || r === 'throw' || r === 'no_bridge') return needUpdate();
    msg('الطباعة ماشتغلتش (' + r + ').', true);
    return false;
   });
  }
  if (nativeish()) return Promise.resolve(needUpdate());
  return toBlob(cv).then(function (b) {
   if (!b) { msg('مش قادر أطلع صورة الكارنيه', true); return false; }
   var u = URL.createObjectURL(b), w = null;
   try { w = window.open('', '_blank'); } catch (e) { w = null; }
   if (!w) { msg('الطباعة مش متاحة هنا — هنزّل الصورة واطبعها من معرض الصور'); return save(d); }
   w.document.write('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>كارنيه كابتن طيّار</title>' +
    '<style>body{margin:0;padding:16px;background:#fff;font-family:Tajawal,sans-serif;text-align:center}' +
    'img{max-width:100%;width:360px;height:auto}@media print{body{padding:0}}</style></head><body>' +
    '<img src="' + u + '" onload="setTimeout(function(){window.print()},300)"></body></html>');
   w.document.close();
   msg('لو شاشة الطباعة مظهرتش، نزّل الصورة واطبعها من معرض الصور');
   return true;
  });
 }

 window.CapCard = { code: code, url: url, html: html, paint: paint, qr: qrSVG, matrix: matrix, draw: draw, save: save, share: share, print: print, fmtPhone: fmtPhone, esc: esc, style: style, msg: msg };
})();
