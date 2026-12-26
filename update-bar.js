/* update-bar.js — شريط «فيه نسخة جديدة من طيّار»
   بيقارن نسخة التطبيق المثبتة (versionCode من جسر Capacitor) بآخر Release على GitHub
   ويوري #uba لو فيه أحدث. الكاش ٦ ساعات، ومفيش شريط ولا صوت لو النت وقع.

   المصدر الأساسي: GitHub releases (بيتحدّث لوحده مع كل بناء APK — مفيش حاجة تتظبط بإيد).
   لو GitHub مش راضي يرد (نت أو حد الطلبات): آخر رقم محفوظ، وبعده صف app_versions.
   وفي حالة الرجوع لصف app_versions، زرار التحميل بيودي على releases/latest
   (أحدث نسخة فعلًا) مش على رقم الصف، عشان مفيش حد ينزّل APK قديم. */
(function () {
 'use strict';
 var KEY = 'tayar_rel_cache';
 var TTL = 20 * 60 * 1000;
 var DISMISSED = false;
 var API = 'https://api.github.com/repos/Apdla-coder/Tayar/releases/latest';
 var APK_LATEST = 'https://github.com/Apdla-coder/Tayar/releases/latest/download/app-debug.apk';
 var SRC = 'gh';
 var LAST = { cur: 0, next: 0 };

 function $(i) { return document.getElementById(i); }

 function num(v) {
  var m = String(v == null ? '' : v).match(/(\d+)\s*$/);
  return m ? parseInt(m[1], 10) : 0;
 }

 function appVersion() {
  return new Promise(function (res) {
   try {
    var C = window.Capacitor;
    var P = C && C.Plugins && C.Plugins.App;
    if (P && P.getInfo) {
     P.getInfo().then(function (i) {
      var b = num(i && i.build);
      res(b || num(i && i.version));
     }, function () { res(0); });
     return;
    }
   } catch (e) {}
   res(0);
  });
 }

 function cacheGet(anyAge) {
  try {
   var c = JSON.parse(localStorage.getItem(KEY) || '{}');
   if (c && c.n && (anyAge || Date.now() - c.t < TTL)) return parseInt(c.n, 10) || 0;
  } catch (e) {}
  return 0;
 }

 function cacheSet(n) {
  try { localStorage.setItem(KEY, JSON.stringify({ n: n, t: Date.now() })); } catch (e) {}
 }

 /* آخر Release على GitHub */
 function fromGitHub() {
  return new Promise(function (res) {
   var done = false;
   function fin(n) { if (!done) { done = true; res(n || 0); } }
   setTimeout(function () { fin(0); }, 7000);
   try {
    fetch(API, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } })
     .then(function (r) { return r && r.ok ? r.json() : null; })
     .then(function (j) {
      var n = 0;
      if (j) {
       var m = String(j.tag_name || j.name || '').match(/(\d+)/);
       if (m) n = parseInt(m[1], 10);
      }
      if (n) cacheSet(n);
      fin(n);
     }, function () { fin(0); });
   } catch (e) { fin(0); }
  });
 }

 /* صف app_versions — احتياطي بس (مش بيتحدّث لوحده) */
 function fromRow() {
  return new Promise(function (res) {
   var done = false;
   function fin(n) { if (!done) { done = true; res(n || 0); } }
   setTimeout(function () { fin(0); }, 5000);
   try {
    var U = window.SB_URL, K = window.SB_KEY;
    if (!U || !K) { fin(0); return; }
    fetch(U + '/rest/v1/app_versions?select=version_code&platform=eq.android&limit=1', {
     cache: 'no-store',
     headers: { apikey: K, Authorization: 'Bearer ' + K, Accept: 'application/json' }
    }).then(function (r) { return r && r.ok ? r.json() : null; })
     .then(function (j) {
      var n = 0;
      if (j && j.length) n = parseInt(j[0].version_code, 10) || 0;
      fin(n);
     }, function () { fin(0); });
   } catch (e) { fin(0); }
  });
 }

 function latestRelease() {
  var cached = cacheGet(false);
  if (cached) { SRC = 'gh'; return Promise.resolve(cached); }
  return fromGitHub().then(function (n) {
   if (n) { SRC = 'gh'; return n; }
   var stale = cacheGet(true);
   if (stale) { SRC = 'gh'; return stale; }
   return fromRow().then(function (r) { SRC = 'row'; return r; });
  });
 }

 function show(cur, next) {
  var bar = $('uba');
  if (!bar || DISMISSED) return;
  var t = $('ubat');
  if (t) t.textContent = 'نسختك ' + cur + ' · الجديدة ' + next;
  var a = $('ubab');
  if (a) {
   a.href = SRC === 'gh'
    ? 'https://github.com/Apdla-coder/Tayar/releases/download/apk-' + next + '/app-debug.apk'
    : APK_LATEST;
   a.setAttribute('target', '_blank');
   a.setAttribute('rel', 'noopener');
  }
  bar.classList.add('on');
 }

 function settingsLine(cur, next) {
  try {
   var el = $('stVer');
   if (!el) return;
   var base = el.textContent || '';
   var app = cur ? (' · التطبيق ' + cur) : '';
   var up = (cur && next && next > cur) ? (' · فيه ' + next) : '';
   el.textContent = base + app + up;
  } catch (e) {}
 }

 function run() {
  var bar = $('uba');
  if (bar && $('ubax')) {
   $('ubax').onclick = function () {
    DISMISSED = true;
    bar.classList.remove('on');
   };
  }
  if (!bar) return;
  Promise.all([appVersion(), latestRelease()]).then(function (a) {
   var cur = a[0], next = a[1];
   LAST = { cur: cur, next: next };
   settingsLine(cur, next);
   if (!cur || !next || next <= cur) return;
   show(cur, next);
  }, function () {});
 }

 if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
 else run();
 try { setInterval(run, 10 * 60 * 1000); } catch (e) {}
 try { document.addEventListener('visibilitychange', function () { if (!document.hidden) run(); }); } catch (e) {}
 try { window.TayarUpdateBar = { check: run, relabel: function () { settingsLine(LAST.cur, LAST.next) } }; } catch (e) {}
})();
