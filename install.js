/* عرض تثبيت التطبيق (PWA) لمن يفتح الرابط من المتصفح
   - Chrome / Edge / Samsung Internet: بانر "ثبّت Tayar" + زر تثبيت حقيقي (beforeinstallprompt)
   - iPhone (Safari): بانر بتعليمات "إضافة إلى الشاشة الرئيسية" لأن آبل مفيهاش زر تثبيت برمجي
   - مبيظهرش لو التطبيق متثبّت ومفتوح كتطبيق، ولو الزائر قفله مبيرجعش لمدة ٧ أيام */
(function () {
  'use strict';
  var KEY = 'tayar_install_dismissed', DAYS = 7, dp = null, bar = null, SHOWN = 'tayar_install_shown';
  var ua = navigator.userAgent || '';
  var ios = /iphone|ipad|ipod/i.test(ua) && !window.MSStream;

  function standalone() {
    return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  }
  function recently() {
    try { return Date.now() - (+localStorage.getItem(KEY) || 0) < DAYS * 864e5; } catch (e) { return false; }
  }

  var CSS = '\
.ti{position:relative;z-index:auto;margin:8px 12px 0;display:flex;align-items:center;gap:12px;\
padding:10px 12px;border-radius:16px;background:#1a1d24;color:#f1f3f6;direction:rtl;\
font-family:Tajawal,system-ui,"Segoe UI",Tahoma,sans-serif;box-shadow:0 12px 34px rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.14);\
animation:tiIn .45s cubic-bezier(.2,.8,.2,1) both;max-width:520px;margin-inline:auto}\
@keyframes tiIn{from{transform:translateY(-14px);opacity:0}to{transform:none;opacity:1}}\
.ti img{flex:none;width:44px;height:44px;border-radius:12px}\
.ti div{flex:1;min-width:0;line-height:1.4}\
.ti b{display:block;font-size:15px}\
.ti small{color:#9aa3b2;font-size:12px}\
.ti button{flex:none;border:0;border-radius:12px;padding:10px 14px;font:800 14px Tajawal,system-ui,sans-serif;background:#ff6b1a;color:#fff}\
.ti .tx{background:transparent;color:#9aa3b2;padding:8px 6px;font-size:18px;font-weight:400}\
@media (prefers-reduced-motion:reduce){.ti{animation:none}}';

  function syncBtn() {
    var b = document.getElementById('instBtn');
    if (b) b.style.display = (!standalone() && (dp || ios)) ? 'block' : 'none';
  }

  /* الشريط بيستنى دوره: مبيظهرش وفيه شيت أو جولة مفتوحة، ومبيظهرش لو الشيت دق قبل كده */
  function canAsk() { return !standalone() && !recently() && (!!dp || ios); }
  function free() { try { return window.TYFREE ? window.TYFREE() : true; } catch (e) { return true; } }

  function hide(remember) {
    if (bar) { bar.remove(); bar = null; }
    if (remember) { try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {} }
  }

  function show(tries) {
    if (bar || standalone()) return;
    if (!canAsk()) return;
    if (!free()) { if ((tries || 0) < 40) setTimeout(function () { show((tries || 0) + 1); }, 1500); return; }
    if (!document.getElementById('ti-css')) {
      var st = document.createElement('style'); st.id = 'ti-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    try { localStorage.setItem(SHOWN, '1'); } catch (e) {}
    bar = document.createElement('div');
    bar.className = 'ti'; bar.setAttribute('role', 'dialog');
    bar.innerHTML = '<img src="icon-192.png" alt="">' +
      (ios
        ? '<div><b>ثبّت Tayar على موبايلك</b><small>اضغط زر المشاركة ⬆️ ثم "إضافة إلى الشاشة الرئيسية"</small></div>'
        : '<div><b>ثبّت Tayar على موبايلك</b><small>يفتح زي أي تطبيق، وبأيقونة على الشاشة</small></div><button type="button" data-i="go">تثبيت</button>') +
      '<button type="button" class="tx" data-i="x" aria-label="إغلاق">✕</button>';
    bar.addEventListener('click', function (e) {
      var a = e.target.getAttribute && e.target.getAttribute('data-i');
      if (a === 'go') install();
      else if (a === 'x') hide(true);
    });
    var vo=document.querySelector('#vo');
    var host=document.querySelector('#app header')||document.querySelector('header');
    if(host&&host.parentNode)host.parentNode.insertBefore(bar,host.nextSibling);
    else if(vo)vo.insertBefore(bar,vo.firstChild);
    else document.body.insertBefore(bar,document.body.firstChild)
  }

  async function install() {
    if (ios && !dp) { show(); return; }
    if (!dp) return;
    hide(false);
    dp.prompt();
    try { await dp.userChoice; } catch (e) {}
    dp = null; syncBtn();
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    dp = e; syncBtn();
    if (!standalone() && !recently()) setTimeout(function () { show(0); }, 1800);
  });
  window.addEventListener('appinstalled', function () { dp = null; hide(false); syncBtn(); });

  document.addEventListener('DOMContentLoaded', function () {
    syncBtn();
    if (ios && !standalone() && !recently()) setTimeout(function () { show(0); }, 2500);
  });

  window.TayarInstall = { install: install, canAsk: canAsk };
})();
