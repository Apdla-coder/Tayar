(function () {
  var STEPS = [
    { ico: 'logo', title: 'أهلاً يا كابتن', line: 'طيّار بنها بيسجّل أوردراتك وشيفتك وبيحسب صافي مكسبك لوحده. جولة سريعة وتبقى خبير.',
      chips: ['الشحن + التيبس − العمولة = مكسبك'] },
    { target: '#shb', ico: '⏱️', title: 'ابدأ الشفت', line: 'أول حاجة في يومك. من غير شفت شغال مش هتقدر تسجّل أوردر.',
      chips: ['بيفضل شغال لحد ما تنهيه', 'تنبيه كل ٤ ساعات لو نسيته', 'اسمح بالإشعارات'] },
    { target: '#add', ico: '➕', title: 'أوردر جديد', line: 'استلمت أوردر؟ اضغط هنا واكتب الرقم والعنوان والسعر والشحن.',
      chips: ['رقم العميل بس هو الإجباري', 'العمولة بتتحسب لوحدها', 'بتشوف مكسبك قبل ما تحفظ'] },
    { target: '#list', ico: '📞', title: 'كارت الأوردر', line: 'كل أوردر في كارت: العنوان والرقم والإجمالي، وتحتهم الأزرار.',
      chips: ['اتصال بالعميل', 'واتساب على رقمه', 'رقم تاني لو سجلته'] },
    { target: '#list', ico: '✅', title: 'التسليم والتيبس', line: 'وصّلت؟ اضغط تم التسليم وهيسألك لو جالك تيبس.',
      chips: ['تراجع بيرجّع الأوردر ويمسح التيبس', 'تعديل لأي بيان', 'إلغاء من غير ما يتمسح، ورجّعه وقت ما تحب'] },
    { target: '#qs', ico: '⚡', title: 'الملخص السريع', line: 'عدد الأوردرات، كام اتسلّم، وصافي مكسبك للفترة اللي إنت فيها.', chips: [] },
    { target: '#tabs', ico: '🗓️', title: 'اختار الفترة', line: 'الأرقام كلها بتتغير حسب اللي تختاره هنا.',
      chips: ['الشفت الحالي', 'آخر ٧ أيام', 'يوم معيّن وشفت جواه', 'الكل'] },
    { target: '#vt', ico: '📊', title: 'الإحصائيات', line: 'بدّل بين الأوردرات والإحصائيات في أي وقت.',
      chips: ['صافي مكسبك ومكسب الساعة', 'ساعات وأيام الشغل', 'إجمالي التيبس وأعلى تيبس', 'رسم آخر ٧ أيام'] },
    { target: '#gb', ico: '⚙️', title: 'الإعدادات', line: 'اسمك وصورتك والعمولة وكلمة السر. وكل ده محفوظ على حسابك على أي جهاز.',
      chips: ['العمولة نسبة أو مبلغ ثابت', 'تغييرها مش بيمس أوردراتك القديمة'] },
    { ico: '🚀', title: 'يلا بينا', line: 'جاهز؟ ابدأ الشفت وسجّل أول أوردر. الشرح تلاقيه تاني من ⚙️.', chips: [], end: true }
  ];

  var hooks = {
    isDone: async function () { return !!(window.cfg && window.cfg.tour_done); },
    markDone: async function () {
      if (!window.cfg || window.cfg.tour_done) return;
      window.cfg.tour_done = true;
      try { await window.saveProf(); } catch (e) {}
    }
  };

  var css = '\
.tr-bk{position:fixed;inset:0;z-index:99997;touch-action:manipulation}\
.tr-hole{position:fixed;z-index:99998;border-radius:16px;pointer-events:none;box-shadow:0 0 0 9999px rgba(18,12,8,.74);transition:left .35s cubic-bezier(.3,1.2,.4,1),top .35s cubic-bezier(.3,1.2,.4,1),width .35s cubic-bezier(.3,1.2,.4,1),height .35s cubic-bezier(.3,1.2,.4,1)}\
.tr-hole::after{content:"";position:absolute;inset:-3px;border-radius:19px;border:3px solid #ff7a2e;animation:trp 1.4s ease-out infinite}\
.tr-hole.off::after{display:none}\
@keyframes trp{0%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.18)}}\
.tr-card{position:fixed;z-index:99999;left:12px;right:12px;margin:0 auto;max-width:420px;direction:rtl;font-family:inherit;color:#2a1f17;background:linear-gradient(160deg,#fffaf5,#fff1e4);border-radius:26px;padding:20px 18px 16px;box-shadow:0 24px 60px rgba(0,0,0,.45),0 0 0 1px rgba(255,122,46,.25);max-height:78vh;overflow:auto;transform:translateY(24px) scale(.96);opacity:0;transition:transform .45s cubic-bezier(.2,1.3,.4,1),opacity .25s}\
.tr-card.in{transform:none;opacity:1}\
.tr-card.mid{top:50%;margin-top:-190px}\
.tr-bd{display:flex;gap:12px;align-items:center;margin-bottom:8px}\
.tr-ic{flex:0 0 auto;width:54px;height:54px;border-radius:18px;background:linear-gradient(135deg,#ff9b4a,#ff5a1f);display:flex;align-items:center;justify-content:center;font-size:28px;box-shadow:0 8px 18px rgba(255,90,20,.4);animation:trw .6s cubic-bezier(.2,1.6,.4,1) both}\
.tr-ic img{width:34px;height:34px;object-fit:contain}\
@keyframes trw{0%{transform:scale(.3) rotate(-18deg)}100%{transform:none}}\
.tr-card h3{margin:0;font-size:21px;line-height:1.3}\
.tr-card p{margin:0 0 10px;font-size:15px;line-height:1.7;color:#5a4a3d}\
.tr-ch{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}\
.tr-ch span{background:rgba(255,122,46,.13);color:#b4410c;border-radius:99px;padding:5px 11px;font-size:12.5px;font-weight:700;animation:trc .4s both}\
@keyframes trc{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}\
.tr-dots{display:flex;gap:5px;justify-content:center;margin:2px 0 12px}\
.tr-dots i{width:7px;height:7px;border-radius:99px;background:#e8d6c6;transition:all .3s}\
.tr-dots i.on{width:22px;background:#ff6b1a}\
.tr-row{display:flex;gap:8px;align-items:center}\
.tr-row button{font:inherit;border:0;border-radius:14px;padding:12px 16px;font-size:15px;font-weight:800;cursor:pointer;touch-action:manipulation}\
.tr-row button:active{transform:scale(.96)}\
.tr-nx{flex:1;background:linear-gradient(135deg,#ff8a3d,#ff5a1f);color:#fff;box-shadow:0 8px 18px rgba(255,90,20,.35)}\
.tr-pv{background:#f0e3d8;color:#5a4a3d}\
.tr-sk{background:none!important;color:#9a8878;padding:12px 6px!important;font-weight:600!important}\
.tr-cf{position:fixed;top:-20px;z-index:100000;font-size:22px;pointer-events:none;animation:trf 1.8s ease-in forwards}\
@keyframes trf{to{transform:translateY(105vh) rotate(360deg);opacity:.9}}\
[data-theme="dark"] .tr-card{background:linear-gradient(160deg,#241c17,#1b1512);color:#f6eee7;box-shadow:0 24px 60px rgba(0,0,0,.6),0 0 0 1px rgba(255,122,46,.3)}[data-theme="dark"] .tr-card p{color:#c8b8aa}[data-theme="dark"] .tr-ch span{background:rgba(255,122,46,.18);color:#ffb380}[data-theme="dark"] .tr-dots i{background:#3a2e27}[data-theme="dark"] .tr-pv{background:#2e2520;color:#e8d9cc}[data-theme="dark"] .tr-sk{color:#9a8878}}\
@media (prefers-reduced-motion:reduce){.tr-hole,.tr-card,.tr-ic,.tr-ch span{transition:none;animation:none}.tr-hole::after{animation:none}.tr-cf{display:none}}';

  var bk, hole, card, idx = 0, running = false, token = 0;

  function visible(el) {
    if (!el) return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function confetti() {
    var e = ['🎉', '🛵', '🧡', '✨', '💸', '🎊'];
    for (var i = 0; i < 16; i++) {
      var c = document.createElement('div');
      c.className = 'tr-cf';
      c.textContent = e[i % e.length];
      c.style.left = Math.random() * 100 + 'vw';
      c.style.animationDelay = Math.random() * 0.6 + 's';
      c.style.fontSize = 16 + Math.random() * 16 + 'px';
      document.body.appendChild(c);
      (function (n) { setTimeout(function () { n.remove(); }, 2600); })(c);
    }
  }

  async function show(i) {
    idx = i;
    var my = ++token;
    var s = STEPS[i];
    var el = s.target ? document.querySelector(s.target) : null;
    var ok = visible(el);
    card.classList.remove('in');
    if (ok) {
      var r0 = el.getBoundingClientRect();
      var tall = r0.height > window.innerHeight * 0.5;
      try { el.scrollIntoView({ block: tall ? 'start' : 'center', behavior: 'smooth' }); } catch (e) {}
      await wait(380);
      if (my !== token || !running) return;
    }
    var dots = '';
    for (var d = 0; d < STEPS.length; d++) dots += '<i' + (d === i ? ' class="on"' : '') + '></i>';
    var chips = (s.chips || []).map(function (c, k) { return '<span style="animation-delay:' + (0.12 + k * 0.07) + 's"></span>'; }).join('');
    card.innerHTML =
      '<div class="tr-bd"><div class="tr-ic"></div><h3></h3></div><p></p>' +
      (chips ? '<div class="tr-ch">' + chips + '</div>' : '') +
      '<div class="tr-dots">' + dots + '</div>' +
      '<div class="tr-row">' +
      (i > 0 ? '<button class="tr-pv">رجوع</button>' : '') +
      '<button class="tr-nx">' + (i === STEPS.length - 1 ? 'يلا نبدأ' : (i === 0 ? 'يلا بينا' : 'التالي')) + '</button>' +
      (i < STEPS.length - 1 ? '<button class="tr-sk">تخطي</button>' : '') +
      '</div>';
    var ic = card.querySelector('.tr-ic');
    if (s.ico === 'logo') { var im = document.createElement('img'); im.src = 'logo-orange.png'; im.alt = ''; ic.appendChild(im); } else ic.textContent = s.ico;
    card.querySelector('h3').textContent = s.title;
    card.querySelector('p').textContent = s.line;
    [].forEach.call(card.querySelectorAll('.tr-ch span'), function (n, k) { n.textContent = s.chips[k]; });
    card.querySelector('.tr-nx').onclick = function () { i === STEPS.length - 1 ? finish(true) : show(i + 1); };
    var pv = card.querySelector('.tr-pv'); if (pv) pv.onclick = function () { show(i - 1); };
    var sk = card.querySelector('.tr-sk'); if (sk) sk.onclick = function () { finish(false); };

    var vw = window.innerWidth, vh = window.innerHeight;
    card.classList.remove('mid');
    card.style.top = card.style.bottom = '';
    if (ok) {
      var r = el.getBoundingClientRect(), p = 6;
      var h = Math.min(r.height, vh * 0.35);
      hole.classList.remove('off');
      Object.assign(hole.style, { left: r.left - p + 'px', top: r.top - p + 'px', width: r.width + p * 2 + 'px', height: h + p * 2 + 'px' });
      var center = r.top + h / 2;
      if (center > vh * 0.5) card.style.top = 'calc(env(safe-area-inset-top,0px) + 10px)';
      else card.style.bottom = 'calc(env(safe-area-inset-bottom,0px) + 10px)';
    } else {
      hole.classList.add('off');
      Object.assign(hole.style, { left: vw / 2 + 'px', top: vh / 2 + 'px', width: '0px', height: '0px' });
      card.classList.add('mid');
      card.style.marginTop = '';
      card.style.top = Math.max(10, (vh - 330) / 2) + 'px';
    }
    requestAnimationFrame(function () { requestAnimationFrame(function () { card.classList.add('in'); }); });
    if (s.end) confetti();
  }

  async function finish(done) {
    running = false;
    token++;
    if (bk) bk.remove();
    if (hole) hole.remove();
    if (card) card.remove();
    window.removeEventListener('resize', onResize);
    await hooks.markDone();
  }
  var onResize = function () { if (running) show(idx); };

  function start() {
    if (running) return;
    if (!document.getElementById('tour-css')) {
      var st = document.createElement('style'); st.id = 'tour-css'; st.textContent = css;
      document.head.appendChild(st);
    }
    bk = document.createElement('div'); bk.className = 'tr-bk';
    hole = document.createElement('div'); hole.className = 'tr-hole off';
    card = document.createElement('div'); card.className = 'tr-card';
    document.body.append(bk, hole, card);
    running = true;
    window.addEventListener('resize', onResize);
    show(0);
  }

  async function maybeStart() {
    if (!(await hooks.isDone())) start();
  }

  window.AppTour = { start: start, maybeStart: maybeStart, hooks: hooks, steps: STEPS };
})();
