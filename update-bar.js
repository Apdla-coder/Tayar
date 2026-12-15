/* update-bar.js — شريط «فيه نسخة جديدة من طيّار»
   بيقارن نسخة التطبيق المثبتة (versionCode من جسر Capacitor) بآخر Release على GitHub
   ويوري #uba لو فيه أحدث. الكاش ٦ ساعات، ومفيش شريط ولا صوت لو النت وقع. */
(function () {
 'use strict';
 var KEY = 'tayar_rel_cache';
 var TTL = 6 * 60 * 60 * 1000;
 var DISMISSED = false;
 var API = 'https://api.github.com/repos/Apdla-coder/Tayar/releases/latest';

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

 function latestRelease() {
  return new Promise(function (res) {
   var now = Date.now();
   try {
    var c = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (c && c.n && now - c.t < TTL) { res(c.n); return; }
   } catch (e) {}
   var done = false;
   function fin(n) { if (!done) { done = true; res(n); } }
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
      if (n) { try { localStorage.setItem(KEY, JSON.stringify({ n: n, t: Date.now() })); } catch (e) {} }
      fin(n);
     }, function () { fin(0); });
   } catch (e) { fin(0); }
  });
 }

 function show(cur, next) {
  var bar = $('uba');
  if (!bar || DISMISSED) return;
  var t = $('ubat');
  if (t) t.textContent = 'نسختك ' + cur + ' · الجديدة ' + next;
  var a = $('ubab');
  if (a) {
   a.href = 'https://github.com/Apdla-coder/Tayar/releases/download/apk-' + next + '/app-debug.apk';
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
   settingsLine(cur, next);
   if (!cur || !next || next <= cur) return;
   show(cur, next);
  }, function () {});
 }

 if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
 else run();
 try { window.TayarUpdateBar = { check: run }; } catch (e) {}
})();
