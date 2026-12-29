/* onboard.js — رحلة أول ما المستخدم يفتح طيّار (كابتن / مطعم)
   تصميم الجولة الثانية (10 شاشات) — الكاركتر في كل خطوة بوضعية مختلفة
   - خطوة «طريقة الشغل» بتحفظ المود على السيرفر بـ tayar_set_mode
   - الكارنيه حقيقي: كود ثابت + QR بيرسم هنا (cap-card.js)
   - المطعم بيعمل طلب حساب، مش تسجيل — بيوصل لإدارة طيّار
   بيتفتح من: login.html (زرار «معنديش حساب») */
(function () {
 'use strict';
 var WA = '201220200747';
 var POSES = 'assets/poses/';

 /* التسجيل مقفول دلوقتي، فرحلة الكابتن بقت شاشتين بس (تعريف → مقفول) بدل ما العميل
    يعدّي «انت مين؟» و«بتشتغل إزاي؟» ويسيب بيانات وبعدين يعرف إن التسجيل مقفول.
    لما التسجيل يفتح تاني: خلي CLOSED = false وهترجع الرحلة الكاملة. */
 var CLOSED = true;
 var STEPS = CLOSED
  ? { cap: ['hero', 'closed'], rest: ['hero', 'who', 'rest', 'sent'] }
  : { cap: ['hero', 'who', 'mode', 'name', 'phone', 'city', 'pass', 'done'], rest: ['hero', 'who', 'rest', 'sent'] };
 var META = {
  hero: { pose: '01-wave' },
  who: { pose: '02-point' },
  mode: { pose: '03-think' },
  name: { pose: '04-clipboard' },
  phone: { pose: '05-phone' },
  city: { pose: '06-salute' },
  pass: { pose: '07-crossed' },
  done: { pose: '08-celebrate' },
  rest: { pose: '09-present' },
  sent: { pose: '10-thumb' },
  closed: { pose: '07-crossed' }
 };
 var CITIES = ['بنها', 'القاهرة', 'الجيزة', 'شبرا الخيمة', 'طنطا', 'الزقازيق', 'المنصورة', 'شبين الكوم', 'الإسكندرية', 'العاشر من رمضان', 'قليوب', 'كفر شكر'];
 var CARRIERS = { '010': ['فودافون', '#e60000'], '011': ['اتصالات', '#3fae2a'], '012': ['أورنج', '#ff7900'], '015': ['وي', '#8a3ffc'] };

 var S = {
  role: 'cap', tab: 'cap', step: 'hero', mode: 'captain',
  name: '', phone: '', city: '', pw: '', restName: '', restPhone: '', restCity: '',
  busy: false, err: '', uid: '', leaving: false
 };
 var el = null, timer = null;

 function $(i) { return document.getElementById(i); }
 function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
 function words(v) { return String(v || '').trim().split(/\s+/).filter(Boolean); }
 function first() { return words(S.name)[0] || ''; }
 function digits(v) { return String(v || '').replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/\D/g, ''); }
 function phoneNorm(v) {
  var d = digits(v);
  if (d.indexOf('0020') === 0) d = d.slice(4); else if (d.indexOf('20') === 0 && d.length === 12) d = d.slice(2);
  if (d.length === 10 && d.charAt(0) === '1') d = '0' + d;
  return /^01[0125]\d{8}$/.test(d) ? d : '';
 }
 function nameOk(v) {
  var w = words(v);
  return w.length >= 3 && w.every(function (x) { return x.length >= 2; }) && /^[\u0600-\u06FFa-zA-Z\s]+$/.test(String(v));
 }
 function pad(n) { return (n < 10 ? '0' : '') + n; }
 function flow() { return STEPS[S.role]; }
 function idx() { return flow().indexOf(S.step); }

 var CSS = [
  '.ob{position:fixed;inset:0;z-index:100000;display:flex;flex-direction:column;direction:rtl;overflow:hidden;',
  'font-family:"IBM Plex Sans Arabic",Tajawal,"Segoe UI",Tahoma,sans-serif;line-height:1.6;',
  '--ob-bg:#0b0e12;--ob-st:#151a20;--ob-tx:#f5f0ea;--ob-mu:#a7a19a;--ob-line:rgba(255,255,255,.10);',
  '--ob-num:rgba(255,255,255,.055);--ob-pr:#ff6b1a;--ob-pr2:#ff8a3d;--ob-card:#141922;--ob-in:#fff;',
  'background:var(--ob-bg);color:var(--ob-tx)}',
  'html[data-theme="light"] .ob{--ob-bg:#f7f2ec;--ob-st:#efe7dc;--ob-tx:#14181f;--ob-mu:#6f6a60;',
  '--ob-line:rgba(0,0,0,.10);--ob-num:rgba(0,0,0,.05);--ob-card:#fff;--ob-in:#14181f}',
  '.ob *{box-sizing:border-box}',
  '.ob>*{max-width:560px;width:100%;margin:0 auto}',
  '.ob button{font-family:inherit;cursor:pointer}',
  '.ob-top{flex:none;display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top,0px)) 16px 8px;background:var(--ob-bg)}',
  '.ob-back{flex:none;width:34px;height:34px;border-radius:11px;border:1px solid var(--ob-line);background:transparent;color:var(--ob-tx);font-size:18px;line-height:1;padding:0;display:flex;align-items:center;justify-content:center}',
  '.ob-back[hidden]{display:none}',
  '.ob-skip{flex:none;border:1px solid var(--ob-line);background:transparent;color:var(--ob-mu);border-radius:10px;padding:7px 12px;font-size:13px;font-weight:700;line-height:1}',
  '.ob-toast{position:absolute;left:16px;right:16px;bottom:calc(104px + env(safe-area-inset-bottom,0px));background:rgba(20,25,34,.97);color:#fff;border-radius:14px;padding:12px 14px;font-size:13.5px;font-weight:700;text-align:center;box-shadow:0 12px 30px rgba(0,0,0,.35);opacity:0;transform:translateY(8px);transition:opacity .25s ease,transform .25s ease;pointer-events:none;z-index:6}',
  '.ob-toast.on{opacity:1;transform:none}',
  '.ob-cnt{font-size:12.5px;letter-spacing:.12em;color:var(--ob-mu);font-weight:600;direction:ltr}',
  '.ob-brand{margin-inline-end:auto;display:flex;align-items:center;gap:7px;color:var(--ob-pr);font-weight:800;font-size:15px}',
  '.ob-brand img{width:22px;height:22px;border-radius:6px;display:block}',
  '.ob-stage{position:relative;flex:none;height:clamp(190px,32vh,290px);background:var(--ob-st);overflow:hidden}',
  '.ob-stage.sm{height:clamp(160px,23vh,215px)}',
  '.ob-bar{position:absolute;left:16px;top:14px;width:54px;height:4px;border-radius:4px;background:var(--ob-line);z-index:3;overflow:hidden}',
  '.ob-bar i{display:block;height:100%;width:0;background:var(--ob-pr);border-radius:4px;transition:width .45s ease}',
  '.ob-num{position:absolute;left:-3%;bottom:-9%;font-family:"Baloo Bhaijaan 2",Tajawal,sans-serif;font-size:clamp(150px,44vw,270px);line-height:.78;font-weight:800;color:var(--ob-num);letter-spacing:-.05em;user-select:none}',
  '.ob-pose{position:absolute;right:4%;bottom:0;height:94%;width:auto;max-width:82%;object-fit:contain;object-position:bottom right;z-index:2;',
  'filter:drop-shadow(0 10px 24px rgba(0,0,0,.35))}',
  '.ob-body{flex:1;min-height:0;overflow:auto;padding:18px 20px 8px;-webkit-overflow-scrolling:touch}',
  '.ob-eyebrow{color:var(--ob-pr);font-weight:800;font-size:13px;margin:0 0 6px}',
  '.ob-h1{font-family:"Baloo Bhaijaan 2",Tajawal,sans-serif;font-size:clamp(30px,8.6vw,42px);line-height:1.22;font-weight:800;margin:0 0 10px;letter-spacing:-.01em}',
  '.ob-h1 em{font-style:normal;color:var(--ob-pr)}',
  '.ob-sub{margin:0;color:var(--ob-mu);font-size:14.5px;line-height:1.75}',
  '.ob-opts{margin-top:16px;border-top:1px solid var(--ob-line)}',
  '.ob-opt{display:flex;align-items:center;gap:12px;width:100%;background:none;border:0;border-bottom:1px solid var(--ob-line);padding:15px 2px;text-align:right;color:var(--ob-tx)}',
  '.ob-opt .ob-oi{flex:none;font-size:12.5px;color:var(--ob-mu);font-weight:700;direction:ltr;order:1}',
  '.ob-opt .ob-optx{flex:1;min-width:0;order:2}',
  '.ob-opt .ob-chk{flex:none;width:22px;height:22px;border-radius:5px;border:1.5px solid var(--ob-line);order:3;position:relative;background:transparent}',
  '.ob-opt.on .ob-chk{background:var(--ob-pr);border-color:var(--ob-pr)}',
  '.ob-opt.on .ob-chk::after{content:"";position:absolute;inset:0;background:no-repeat center/13px url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'%23fff\' stroke-width=\'3.4\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'M4 12.5l5.2 5.2L20 7\'/%3E%3C/svg%3E")}',
  '.ob-opt b{display:block;font-size:18px;font-weight:800;line-height:1.35}',
  '.ob-opt small{display:block;color:var(--ob-mu);font-size:13px;line-height:1.6;margin-top:2px}',
  '.ob-opt.on b{color:var(--ob-pr)}',
  '.ob-field{margin-top:15px}',
  '.ob-lbl{display:block;color:var(--ob-mu);font-size:12.5px;font-weight:700;margin-bottom:2px}',
  '.ob-in{width:100%;background:transparent;border:0;border-bottom:2px solid var(--ob-line);color:var(--ob-tx);',
  'font-family:inherit;font-size:24px;font-weight:800;padding:8px 0;outline:0;border-radius:0}',
  '.ob-in:focus{border-color:var(--ob-pr)}',
  '.ob-in::placeholder{color:var(--ob-mu);opacity:.55;font-weight:600}',
  '.ob-in[dir=ltr]{text-align:right;letter-spacing:.02em}',
  '.ob-hint{color:var(--ob-mu);font-size:12.5px;margin-top:8px;min-height:18px}',
  '.ob-hint.bad{color:#ff8a80}',
  '.ob-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}',
  '.ob-chip{border:1px solid var(--ob-line);background:transparent;color:var(--ob-tx);border-radius:99px;padding:8px 14px;font-size:13.5px;font-weight:700}',
  '.ob-chip.on{background:var(--ob-pr);border-color:var(--ob-pr);color:#fff}',
  '.ob-c3{display:flex;gap:8px;margin-top:14px}',
  '.ob-c3 span{flex:1;text-align:center;padding:9px 4px;border-radius:11px;border:1px dashed var(--ob-line);color:var(--ob-mu);font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
  '.ob-c3 span.f{border-style:solid;border-color:var(--ob-pr);color:var(--ob-pr);font-weight:800}',
  '.ob-meter{display:flex;gap:6px;margin-top:12px}',
  '.ob-meter i{flex:1;height:5px;border-radius:5px;background:var(--ob-line)}',
  '.ob-meter i.o{background:var(--ob-pr)}',
  '.ob-badge{display:inline-flex;align-items:center;gap:7px;margin-top:10px;padding:5px 12px;border-radius:99px;background:rgba(255,107,26,.14);color:var(--ob-pr);font-size:12.5px;font-weight:800}',
  '.ob-badge i{width:9px;height:9px;border-radius:50%;display:inline-block}',
  '.ob-eye{position:absolute;left:0;bottom:10px;background:none;border:0;color:var(--ob-mu);font-size:12.5px;font-weight:800;padding:4px 6px}',
  '.ob-err{color:#ff8a80;font-size:13px;margin-top:10px;min-height:18px;line-height:1.6}',
  '.ob-link{display:block;width:100%;background:none;border:0;color:var(--ob-mu);font-size:13px;font-weight:700;padding:8px 0 0;text-decoration:underline;text-underline-offset:3px}',
  '.ob-wabtn{display:flex;align-items:center;justify-content:center;gap:9px;margin-top:16px;padding:15px;border-radius:15px;background:#25d366;color:#08321a;font-size:15px;font-weight:900;text-decoration:none}',
  '.ob-wabtn:active{transform:scale(.99)}',
  '.ob-cardwrap{margin:14px 0 6px}',
  '.ob-cardacts{display:flex;gap:8px;margin-top:10px}',
  '.ob-cardacts button{flex:1;border:1px solid var(--ob-line);background:transparent;color:var(--ob-tx);border-radius:12px;padding:11px;font-size:13px;font-weight:800}',
  '.ob-steps{list-style:none;margin:14px 0 0;padding:0}',
  '.ob-steps li{display:flex;gap:12px;align-items:flex-start;padding:13px 2px;border-top:1px solid var(--ob-line)}',
  '.ob-steps .ob-oi{flex:none;font-size:12.5px;color:var(--ob-mu);font-weight:700;direction:ltr;order:1;padding-top:2px}',
  '.ob-steps div{flex:1;order:2}',
  '.ob-steps b{display:block;font-size:16px;font-weight:800}',
  '.ob-steps small{display:block;color:var(--ob-mu);font-size:12.5px;line-height:1.6;margin-top:2px}',
  '.ob-foot{flex:none;padding:0 0 calc(0px + env(safe-area-inset-bottom,0px))}',
  '.ob-meta{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 20px;border-top:1px solid var(--ob-line);font-size:11.5px;color:var(--ob-mu)}',
  '.ob-meta .ob-tag{direction:rtl;letter-spacing:0;color:var(--ob-pr);font-weight:700}',
  '.ob-cta{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;border:0;',
  'background:var(--ob-pr);color:#fff;padding:22px 22px calc(22px + env(safe-area-inset-bottom,0px));',
  'font-family:"Baloo Bhaijaan 2",Tajawal,sans-serif;font-size:20px;font-weight:800;transition:opacity .2s}',
  '.ob-cta:active{opacity:.9}',
  '.ob-cta[disabled]{background:rgba(255,107,26,.22);color:rgba(255,255,255,.62)}',
  '.ob-cta svg{flex:none;display:block}',
  '.ob-cta .ob-sp{width:18px;height:18px;border:2.4px solid rgba(255,255,255,.45);border-top-color:#fff;border-radius:50%;animation:obsp .7s linear infinite}',
  '@keyframes obsp{to{transform:rotate(360deg)}}',
  '.ob-anim{animation:obIn .38s ease both}',
  '@keyframes obIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}',
  '.ob-pose{animation:obPose .5s ease both}',
  '@keyframes obPose{from{opacity:0;transform:translateY(16px) scale(.98)}to{opacity:1;transform:none}}',
  '@media (prefers-reduced-motion:reduce){.ob-anim,.ob-pose{animation:none}}',
  '@media (max-height:640px){.ob-stage{height:150px}.ob-h1{font-size:26px}}'
 ].join('');

 function style() {
  if ($('ob-css')) return;
  var st = document.createElement('style');
  st.id = 'ob-css'; st.textContent = CSS;
  document.head.appendChild(st);
  if (!$('ob-font')) {
   var lk = document.createElement('link');
   lk.id = 'ob-font'; lk.rel = 'stylesheet';
   lk.href = 'https://fonts.googleapis.com/css2?family=Baloo+Bhaijaan+2:wght@600;700;800&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap';
   document.head.appendChild(lk);
  }
 }

 /* ---------- محتوى الشاشات ---------- */
 function ui() {
  var st = S.step;
  var o = { body: '', cta: 'التالي', tag: '', left: '', dis: false, act: 'next' };

  if (st === 'hero') {
   o.body =
    '<div class="ob-h1">كل أوردراتك.<br><em>تحت إيدك.</em></div>' +
    '<p class="ob-sub">طيّار بيسجّل أوردراتك وشفتك، وينزّل لك صافي مكسبك أوردر بأوردر — من غير دفتر ولا حسابات على الورق.</p>' +
    '<button class="ob-link" type="button" data-a="have">عندي حساب. دخول</button>';
   var nSt = lastStep();
   o.cta = 'يلا نبدأ';
   o.tag = nSt === 1 ? 'خطوة واحدة' : (nSt === 2 ? 'خطوتين' : (nSt + ' خطوات'));
   o.left = nSt <= 2 ? 'حوالي دقيقة' : 'حوالي دقيقتين وتخلص';

  } else if (st === 'who') {
   o.body =
    '<p class="ob-eyebrow">نوع الحساب</p>' +
    '<div class="ob-h1">انت <em>مين؟</em></div>' +
    '<p class="ob-sub">اختار، وأنا هجهّز حسابك خطوة خطوة.</p>' +
    '<div class="ob-opts">' +
     opt('role', 'cap', '01', 'كابتن طيّار', 'بتوصّل أوردرات مطاعم طيّار', S.role === 'cap') +
     opt('role', 'rest', '02', 'صاحب مطعم', 'عايز كابتن لكل طلب من مطعمك.', S.role === 'rest') +
    '</div>';
   o.tag = 'نوع الحساب'; o.left = 'الكابتن بيسجّل بنفسه · المطعم بيبعت طلب';

  } else if (st === 'mode') {
   o.body =
    '<p class="ob-eyebrow">طريقة الشغل</p>' +
    '<div class="ob-h1">بتشتغل <em>إزاي؟</em></div>' +
    '<p class="ob-sub">ده اللي بيحدد الأوردرات اللي توصلك، والعمولة اللي عليك.</p>' +
    '<div class="ob-opts">' +
     opt('mode', 'captain', '01', 'كابتن طيّار', 'أوردرات مطاعم طيّار، والعمولة بتتصفى مع طيّار', S.mode === 'captain') +
     opt('mode', 'indep', '02', 'مستقل', 'بتضيف أوردراتك بنفسك، ومفيش عمولة على حد.', S.mode === 'indep') +
    '</div>';
   o.tag = 'طريقة الشغل'; o.left = 'تقدر تغيّرها بعدين من الإعدادات';

  } else if (st === 'name') {
   var w = words(S.name);
   o.body =
    '<p class="ob-eyebrow">الاسم</p>' +
    '<div class="ob-h1">اسمك <em>إيه؟</em></div>' +
    '<p class="ob-sub">الاسم الثلاثي زي البطاقة، هو اللي هيظهر في كارنيهك.</p>' +
    '<div class="ob-field"><label class="ob-lbl">الاسم الثلاثي</label>' +
    '<input class="ob-in" id="obName" type="text" autocomplete="name" placeholder="اكتب اسمك الثلاثي" value="' + esc(S.name) + '"></div>' +
    '<div class="ob-c3" id="obC3">' +
     '<span class="' + (w[0] ? 'f' : '') + '">' + esc(w[0] || 'الاسم') + '</span>' +
     '<span class="' + (w[1] ? 'f' : '') + '">' + esc(w[1] || 'اسم الأب') + '</span>' +
     '<span class="' + (w[2] ? 'f' : '') + '">' + esc(w[2] || 'اسم الجد') + '</span>' +
    '</div>' +
    '<div class="ob-hint" id="obNameH">بالعربي، زي البطاقة بالظبط</div>';
   o.tag = 'الاسم'; o.left = 'يظهر في كارنيهك وفي التحويلات';
   o.dis = !nameOk(S.name); o.act = 'next';

  } else if (st === 'phone') {
   var d = digits(S.phone), car = d.length >= 3 ? CARRIERS[d.slice(0, 3)] : null;
   o.body =
    '<p class="ob-eyebrow">الرقم</p>' +
    '<div class="ob-h1">الرقم اللي <em>هتدخل بيه.</em></div>' +
    '<p class="ob-sub">عليه بيتحفظ حسابك، ومحدش بيشوفه غيرك.</p>' +
    '<div class="ob-field"><label class="ob-lbl">رقم الموبايل</label>' +
    '<input class="ob-in" id="obPhone" type="tel" inputmode="tel" dir="ltr" maxlength="16" autocomplete="tel" placeholder="01xxxxxxxxx" value="' + esc(S.phone) + '"></div>' +
    (car ? '<span class="ob-badge"><i style="background:' + car[1] + '"></i>' + car[0] + '</span>' : '') +
    '<div class="ob-hint" id="obPhoneH">11 رقم، من غير +20</div>';
   o.tag = 'الرقم'; o.left = 'هو اللي هتدخل بيه التطبيق';
   o.dis = !phoneNorm(S.phone);

  } else if (st === 'city') {
   o.body =
    '<p class="ob-eyebrow">المدينة</p>' +
    '<div class="ob-h1">بتشتغل <em>فين؟</em></div>' +
    '<p class="ob-sub">بيتعرضلك أوردرات منطقتك، وبيحسب شفتك على أساسها.</p>' +
    '<div class="ob-field"><label class="ob-lbl">المدينة</label>' +
    '<input class="ob-in" id="obCity" type="text" autocomplete="address-level2" placeholder="اكتب مدينتك" value="' + esc(S.city) + '"></div>' +
    '<div class="ob-chips" id="obChips">' + CITIES.map(function (c) {
     return '<button class="ob-chip' + (S.city === c ? ' on' : '') + '" type="button" data-a="city" data-v="' + esc(c) + '">' + esc(c) + '</button>';
    }).join('') + '</div>' +
    '<div class="ob-hint">بيتعرض أوردرات المنطقة بس</div>';
   o.tag = 'المدينة'; o.left = 'بيتعرض أوردرات المنطقة بس';
   o.dis = !words(S.city).length;

  } else if (st === 'pass') {
   var sc = S.pw.length >= 6 ? 1 : 0;
   if (S.pw.length >= 8) sc++;
   if (S.pw.length >= 8 && /\d/.test(S.pw) && /[^\d]/.test(S.pw)) sc++;
   o.body =
    '<p class="ob-eyebrow">كلمة السر</p>' +
    '<div class="ob-h1">كلمة <em>السر.</em></div>' +
    '<p class="ob-sub">6 حروف أو أرقام على الأقل. محدش هيشوفها غيرك.</p>' +
    '<div class="ob-field" style="position:relative"><label class="ob-lbl">كلمة السر</label>' +
    '<input class="ob-in" id="obPw" type="' + (S.showPw ? 'text' : 'password') + '" dir="ltr" autocomplete="new-password" placeholder="••••••••" value="' + esc(S.pw) + '">' +
    '<button class="ob-eye" type="button" data-a="eye">' + (S.showPw ? 'إخفاء' : 'إظهار') + '</button></div>' +
    '<div class="ob-meter" id="obMeter"><i class="' + (sc > 0 ? 'o' : '') + '"></i><i class="' + (sc > 1 ? 'o' : '') + '"></i><i class="' + (sc > 2 ? 'o' : '') + '"></i></div>' +
    '<div class="ob-err" id="obErr">' + esc(S.err) + '</div>';
   o.cta = 'اعمل حسابي'; o.tag = 'كلمة السر'; o.left = 'متقولهاش لحد. وطيّار مش هيطلبها منك';
   o.dis = S.pw.length < 6; o.act = 'signup';

  } else if (st === 'done') {
   o.body =
    '<p class="ob-eyebrow">تم التسجيل</p>' +
    '<div class="ob-h1">أهلاً يا <em>' + esc(first() || 'كابتن') + '.</em></div>' +
    '<p class="ob-sub">حسابك جاهز. ده كارنيهك، وهو اللي هيفضل معاك في كل شفت.</p>' +
    '<div class="ob-cardwrap" id="obCard"></div>' +
    '<div class="ob-cardacts"><button type="button" data-a="save">احفظ الكارنيه صورة</button><button type="button" data-a="share">شارك</button></div>';
   o.cta = 'ادخل واشتغل'; o.tag = 'كارنيهك'; o.left = 'كارنيهك موجود في تاب «كابتن» في أي وقت'; o.act = 'enter';

  } else if (st === 'rest') {
   o.body =
    '<p class="ob-eyebrow">حساب مطعم</p>' +
    '<div class="ob-h1">حساب <em>مطعم.</em></div>' +
    '<p class="ob-sub">حساب المطعم بيتفتح من إدارة طيّار، عشان نضبط المنطقة والأسعار معاك الأول. ابعت الطلب وهنكلّمك.</p>' +
    '<div class="ob-field"><label class="ob-lbl">اسم المطعم</label>' +
    '<input class="ob-in" id="obRest" type="text" autocomplete="organization" placeholder="اسم المطعم" value="' + esc(S.restName) + '"></div>' +
    '<div class="ob-field"><label class="ob-lbl">الموبايل</label>' +
    '<input class="ob-in" id="obRPh" type="tel" inputmode="tel" dir="ltr" maxlength="16" placeholder="01xxxxxxxxx" value="' + esc(S.restPhone) + '"></div>' +
    '<div class="ob-field"><label class="ob-lbl">المنطقة</label>' +
    '<input class="ob-in" id="obRCity" type="text" placeholder="بنها" value="' + esc(S.restCity) + '"></div>' +
    '<div class="ob-err" id="obErr">' + esc(S.err) + '</div>' +
    '<button class="ob-link" type="button" data-a="wa">أو كلّمنا على واتساب دلوقتي</button>';
   o.cta = 'ابعت الطلب'; o.tag = 'طلب حساب'; o.left = 'هنرد على واتساب في نفس اليوم';
   o.dis = !(words(S.restName).length && phoneNorm(S.restPhone) && words(S.restCity).length); o.act = 'rest';

  } else if (st === 'closed') {
   var isRest = S.role === 'rest';
   o.body =
    '<p class="ob-eyebrow">التسجيل</p>' +
    '<div class="ob-h1">التسجيل <em>مقفول دلوقتي.</em></div>' +
    '<p class="ob-sub">' + (isRest
      ? 'حساب المطعم بيتفتح من إدارة طيّار. كلّمنا على واتساب ونظبط معاك المنطقة والأسعار والعمولة.'
      : 'بنفتح حسابات الكباتن على دفعات. كلّمنا على واتساب ونسجّلك في الدفعة الجاية.') + '</p>' +
    '<a class="ob-wabtn" href="' + esc(waHref(isRest)) + '" target="_blank" rel="noopener">كلّمنا على واتساب</a>' +
    '<div class="ob-hint">بنرد على واتساب في نفس اليوم</div>';
   o.cta = 'تمام'; o.tag = 'التسجيل مقفول'; o.left = 'كلّمنا على واتساب لو حابب تفتح حساب'; o.act = 'close';

  } else if (st === 'sent') {
   var ph = phoneNorm(S.restPhone) || S.restPhone;
   o.body =
    '<p class="ob-eyebrow">الخطوة الجاية</p>' +
    '<div class="ob-h1">وصلنا <em>طلبك.</em></div>' +
    '<p class="ob-sub">هنكلّمك على ' + esc(ph) + ' نأكد بيانات المطعم.</p>' +
    '<ul class="ob-steps">' +
     '<li><span class="ob-oi">01</span><div><b>طلبك اتسجل</b><small>وصل لإدارة طيّار مع بيانات المطعم.</small></div></li>' +
     '<li><span class="ob-oi">02</span><div><b>مكالمة تأكيد</b><small>بنتفق على المنطقة والأسعار والعمولة.</small></div></li>' +
     '<li><span class="ob-oi">03</span><div><b>الحساب بيتفتح</b><small>بتاخد الرقم والسر، وتدخل من تاب «مطعم».</small></div></li>' +
    '</ul>' +
    '<button class="ob-link" type="button" data-a="wa">لو مفيش مكالمة، كلّمنا على واتساب</button>';
   o.cta = 'تمام'; o.tag = 'تم'; o.left = 'لو مفيش مكالمة، كلّمنا على واتساب'; o.act = 'close';
  }
  return o;
 }

 function opt(act, val, num, title, desc, on) {
  return '<button class="ob-opt' + (on ? ' on' : '') + '" type="button" data-a="' + act + '" data-v="' + val + '">' +
   '<span class="ob-oi">' + num + '</span>' +
   '<span class="ob-optx"><b>' + esc(title) + '</b><small>' + esc(desc) + '</small></span>' +
   '<span class="ob-chk"></span></button>';
 }

 /* رقم واحد لكل حاجة: نفس الرقم في العدّاد فوق والرقم الكبير في الخلفية
    خطوات الكابتن 01..07 (hero..pass) وخطوات المطعم 01..03 (hero..rest) */
 function lastStep() {
  var f = flow(), i = f.indexOf('done');
  if (i < 0) i = f.indexOf('sent');
  if (i < 0) i = f.indexOf('closed');
  return i < 0 ? f.length : i;
 }
 function stepNo() {
  var i = flow().indexOf(S.step);
  return i < 0 ? '' : pad(i + 1);
 }
 function final() { return S.step === 'done' || S.step === 'sent' || S.step === 'closed'; }
 function count() {
  var t = pad(lastStep());
  if (final()) return t + ' / ' + t;
  var s = stepNo();
  return s ? s + ' / ' + t : '';
 }
 function bigNum() { return S.step === 'closed' ? pad(lastStep()) : (final() ? '✓' : stepNo()); }
 function prog() {
  if (final()) return 100;
  var i = flow().indexOf(S.step), t = lastStep();
  if (i < 0 || !t) return 12;
  return Math.max(12, Math.round((i + 1) * 100 / t));
 }

 function shell(u) {
  var m = META[S.step] || META.hero;
  var small = (S.step === 'done' || S.step === 'rest' || S.step === 'sent' || S.step === 'closed');
  var canSkip = !(S.step === 'pass' || S.step === 'rest' || S.step === 'done' || S.step === 'sent' || S.step === 'closed');
  return '<div class="ob-top">' +
   '<span class="ob-brand"><img src="logo-orange.png" alt=""> طيّار بنها</span>' +
   '<span class="ob-cnt">' + count() + '</span>' +
   '<button class="ob-back" type="button" data-a="back" aria-label="رجوع"' + (idx() <= 0 ? ' hidden' : '') + '>' +
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>' +
   '</button>' +
   (canSkip ? '<button class="ob-skip" type="button" data-a="skip" aria-label="تخطي الرحلة">تخطي</button>' : '') +
  '</div>' +
  '<div class="ob-stage' + (small ? ' sm' : '') + '"><span class="ob-bar"><i style="width:' + prog() + '%"></i></span>' +
   '<b class="ob-num">' + bigNum() + '</b>' +
   '<img class="ob-pose" src="' + POSES + m.pose + '.png" alt="">' +
  '</div>' +
  '<div class="ob-body ob-anim" id="obBody">' + u.body + '</div>' +
  '<div class="ob-foot">' +
   '<div class="ob-meta"><span class="ob-tag">' + esc(u.tag) + '</span><span>' + esc(u.left) + '</span></div>' +
   '<button class="ob-cta" type="button" data-a="' + u.act + '"' + (u.dis ? ' disabled' : '') + '>' +
    '<span>' + esc(u.cta) + '</span>' +
    '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H6"/><path d="M12 6l-6 6 6 6"/></svg>' +
   '</button>' +
  '</div>';
 }

 /* ---------- تحديث الحالة بدون إعادة رسم الحقل ---------- */
 function valid() {
  if (S.step === 'name') return nameOk(S.name);
  if (S.step === 'phone') return !!phoneNorm(S.phone);
  if (S.step === 'city') return words(S.city).length > 0;
  if (S.step === 'pass') return S.pw.length >= 6;
  if (S.step === 'rest') return !!(words(S.restName).length && phoneNorm(S.restPhone) && words(S.restCity).length);
  return true;
 }
 function refresh() {
  if (!el) return;
  var b = el.querySelector('.ob-cta'); if (b) b.disabled = !valid();
  var h;
  if (S.step === 'name') {
   var w = words(S.name), c3 = $('obC3');
   if (c3) {
    var sp = c3.children;
    for (var i = 0; i < 3; i++) { if (sp[i]) { sp[i].textContent = w[i] || ['الاسم', 'اسم الأب', 'اسم الجد'][i]; sp[i].className = w[i] ? 'f' : ''; } }
   }
   h = $('obNameH');
   if (h) h.textContent = w.length === 0 ? 'بالعربي، زي البطاقة بالظبط'
    : w.length === 1 ? 'كمّل: اسم الأب'
    : w.length === 2 ? 'وكمان اسم الجد'
    : nameOk(S.name) ? 'تمام ✓' : 'اكتب الاسم بحروف عربي أو إنجليزي بس';
  } else if (S.step === 'phone') {
   var d = digits(S.phone), car = d.length >= 3 ? CARRIERS[d.slice(0, 3)] : null;
   var badge = el.querySelector('.ob-badge'), fld = $('obPhone');
   if (car && fld) {
    if (!badge) {
     badge = document.createElement('span'); badge.className = 'ob-badge';
     fld.parentNode.parentNode.insertBefore(badge, fld.parentNode.nextSibling);
    }
    badge.innerHTML = '<i style="background:' + car[1] + '"></i>' + car[0];
   } else if (badge) badge.remove();
   h = $('obPhoneH');
   if (h) h.textContent = phoneNorm(S.phone) ? 'رقم تمام ✓' : '11 رقم، من غير +20';
  } else if (S.step === 'pass') {
   var sc = S.pw.length >= 6 ? 1 : 0;
   if (S.pw.length >= 8) sc++;
   if (S.pw.length >= 8 && /\d/.test(S.pw) && /[^\d]/.test(S.pw)) sc++;
   var mt = $('obMeter');
   if (mt) for (var j = 0; j < mt.children.length; j++) mt.children[j].className = j < sc ? 'o' : '';
  } else if (S.step === 'city') {
   var chips = $('obChips');
   if (chips) for (var k = 0; k < chips.children.length; k++) {
    var on = chips.children[k].getAttribute('data-v') === S.city;
    chips.children[k].className = 'ob-chip' + (on ? ' on' : '');
   }
  }
 }

 /* ---------- الرسم ---------- */
 function render() {
  if (!el) return;
  var u = ui();
  el.innerHTML = shell(u);
  if (S.step === 'done') {
   try { if (window.CapCard) window.CapCard.paint($('obCard'), cardData()); } catch (e) {}
  }
  var b = $('obBody'); if (b) b.scrollTop = 0;
 }
 function cardData() {
  return { uid: S.uid, name: words(S.name).join(' ') || 'كابتن طيّار', city: S.city.trim(), phone: phoneNorm(S.phone) || S.phone };
 }
 function go(st) { S.step = st; S.err = ''; render(); }
 function next() {
  var f = flow(), i = f.indexOf(S.step);
  if (i < 0 || i >= f.length - 1) return;
  go(f[i + 1]);
 }

 /* ---------- Supabase ---------- */
 var SB_URL = 'https://kuzdbttvyoltjrwazfqh.supabase.co';
 var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt1emRidHR2eW9sdGpyd2F6ZnFoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3MTM3NTUsImV4cCI6MjExMTI4OTc1NX0.aeVgGuzN9Wv9kA30mW8c_khEmVGWkS-6nBJtBWnYxlI';
 function client() {
  if (window.sb && window.sb.auth) return window.sb;
  if (window.__obSB) return window.__obSB;
  if (!window.supabase) return null;
  try {
   window.__obSB = window.supabase.createClient(SB_URL, SB_KEY, { auth: { storageKey: 'tayar_sess_cap', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
   return window.__obSB;
  } catch (e) { return null; }
 }
 function persist() {
  try {
   var raw = localStorage.getItem('tayar_sess_login');
   if (raw && /"access_token"/.test(raw)) {
    localStorage.setItem('tayar_sess_cap', raw);
    localStorage.removeItem('tayar_sess_login');
   }
  } catch (e) {}
 }

 async function signup() {
  if (S.busy) return;
  var sb = client();
  if (!sb) { S.err = 'مفيش اتصال بالإنترنت، جرّب تاني.'; render(); return; }
  S.busy = true; S.err = ''; render();
  var ph = phoneNorm(S.phone), em = ph + '@' + (window.PH_DOMAIN || 'phone.tayar.app');
  try {
   var r = await sb.auth.signUp({ email: em, password: S.pw });
   if (r && r.error) {
    var m = String(r.error.message || '');
    S.busy = false;
    S.err = /already|registered|exists/i.test(m) ? 'الرقم ده معمول بيه حساب قبل كده. ادخل بحسابك بدل ما تعمل واحد جديد.' : (window.authMsg ? window.authMsg(m) : 'الحساب ماتعملش. جرّب تاني.');
    render(); return;
   }
   var sess = r && r.data && r.data.session;
   if (!sess) { S.busy = false; S.err = 'الحساب اتعمل بس محتاج تأكيد من الإدارة. كلّمنا على واتساب.'; render(); return; }
   S.uid = sess.user.id;
   var cfg = Object.assign({ type: 'pct', base: 'fee', val: 0 }, window.DEF || {}, { city: S.city.trim(), full_name: words(S.name).join(' '), mode: S.mode });
   try { await sb.from('profiles').upsert({ user_id: S.uid, name: first(), photo: '', logo: '', cfg: cfg, updated_at: new Date().toISOString() }); } catch (e) {}
   var mok = false;
   try { var mr = await sb.rpc('tayar_set_mode', { p_mode: S.mode }); mok = !!(mr && !mr.error); } catch (e) {}
   if (!mok) { try { var mr2 = await sb.rpc('tayar_set_mode', { mode: S.mode }); mok = !!(mr2 && !mr2.error); } catch (e) {} }
   try { localStorage.setItem('tayar_mode_' + S.uid, S.mode); } catch (e) {}
   persist();
   S.busy = false;
   go('done');
  } catch (e) {
   S.busy = false; S.err = 'حصلت مشكلة في الاتصال، جرّب تاني.'; render();
  }
 }

 async function sendRest() {
  if (S.busy) return;
  var sb = client();
  S.busy = true; S.err = ''; render();
  try {
   if (!sb) throw new Error('nosb');
   var r = await sb.rpc('tayar_rest_request', { p_name: words(S.restName).join(' '), p_phone: phoneNorm(S.restPhone), p_city: words(S.restCity).join(' '), p_note: '' });
   if (!r || r.error) throw new Error('rpc');
   S.busy = false; go('sent');
  } catch (e) {
   S.busy = false;
   S.err = 'مش قادرين نسجّل الطلب دلوقتي. ابعتلنا على واتساب وهنعمله في نفس اليوم.';
   render();
  }
 }

 function waHref(isRest) {
  var t = (isRest ? 'عايز أفتح حساب مطعم على طيّار بنها.' : 'عايز أفتح حساب كابتن على طيّار بنها.')
   + (S.restName ? '\nاسم المطعم: ' + words(S.restName).join(' ') : '')
   + (S.restPhone ? '\nالموبايل: ' + S.restPhone : '')
   + (S.restCity ? '\nالمنطقة: ' + words(S.restCity).join(' ') : '');
  return 'https://wa.me/' + WA + '?text=' + encodeURIComponent(t);
}
function waOpen() {
  var t = 'عايز أفتح حساب مطعم على طيّار بنها.'
   + (S.restName ? '\nاسم المطعم: ' + words(S.restName).join(' ') : '')
   + (S.restPhone ? '\nالموبايل: ' + S.restPhone : '')
   + (S.restCity ? '\nالمنطقة: ' + words(S.restCity).join(' ') : '');
  var u = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(t);
  try { window.open(u, '_blank'); } catch (e) { location.href = u; }
 }

 /* ---------- الأحداث ---------- */
 function onClick(e) {
  var b = e.target.closest ? e.target.closest('[data-a]') : null;
  if (!b) return;
  var a = b.getAttribute('data-a');
  if (a === 'back') { var f = flow(), i = f.indexOf(S.step); if (i > 0) go(f[i - 1]); return; }
  if (a === 'skip') { skipOut(); return; }
  if (a === 'role') { S.role = b.getAttribute('data-v') === 'rest' ? 'rest' : 'cap'; if (S.role === 'cap') S.mode = 'captain'; render(); return; }
  if (a === 'mode') { S.mode = b.getAttribute('data-v') === 'indep' ? 'indep' : 'captain'; render(); return; }
  if (a === 'city') { S.city = b.getAttribute('data-v'); render(); return; }
  if (a === 'eye') { S.showPw = !S.showPw; render(); return; }
  if (a === 'next') { if (valid()) next(); return; }
  if (a === 'signup') { signup(); return; }
  if (a === 'rest') { if (valid()) sendRest(); return; }
  if (a === 'enter') { close(); try { location.replace('index.html'); } catch (e) { location.href = 'index.html'; } return; }
  if (a === 'have') { close(); try { location.href = 'login.html'; } catch (e) {} return; }
  if (a === 'wa') { waOpen(); return; }
  if (a === 'save') { try { window.CapCard.save(cardData()); } catch (e) {} return; }
  if (a === 'share') { try { window.CapCard.share(cardData()); } catch (e) {} return; }
  if (a === 'close') { close(); return; }
 }
 function onInput(e) {
  var id = e.target.id;
  if (id === 'obName') S.name = e.target.value;
  else if (id === 'obPhone') S.phone = e.target.value;
  else if (id === 'obCity') S.city = e.target.value;
  else if (id === 'obPw') S.pw = e.target.value;
  else if (id === 'obRest') S.restName = e.target.value;
  else if (id === 'obRPh') S.restPhone = e.target.value;
  else if (id === 'obRCity') S.restCity = e.target.value;
  else return;
  refresh();
 }
 function onKey(e) {
  if (e.key !== 'Enter') return;
  var t = e.target;
  if (!t || t.tagName !== 'INPUT') return;
  var b = el.querySelector('.ob-cta');
  if (b && !b.disabled) b.click();
 }

 /* ---------- تخطي: رسالة قصيرة وبعدها رجوع ---------- */
 function skipOut() {
  if (S.leaving || !el) return;
  S.leaving = true;
  var t = document.createElement('div');
  t.className = 'ob-toast'; t.id = 'obSkipMsg';
  t.textContent = 'التسجيل مقفول دلوقتي — كلّمنا على واتساب لو حابب تفتح حساب';
  el.appendChild(t);
  requestAnimationFrame(function () { t.classList.add('on'); });
  setTimeout(function () { S.leaving = false; close(); }, 2000);
 }

 /* ---------- فتح / قفل ---------- */
 function open(role, opts) {
  style();
  if (!el) {
   el = document.createElement('div');
   el.className = 'ob'; el.id = 'ob';
   el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
   document.body.appendChild(el);
   el.addEventListener('click', onClick);
   el.addEventListener('input', onInput);
   el.addEventListener('keydown', onKey);
  }
  S.role = role === 'rest' ? 'rest' : 'cap';
  S.tab = (opts && opts.tab) || (S.role === 'rest' ? 'rest' : 'cap');
  S.mode = S.tab === 'indep' ? 'indep' : 'captain';
  S.step = (opts && opts.step && STEPS[S.role].indexOf(opts.step) >= 0) ? opts.step : 'hero';
  S.err = ''; S.busy = false; S.showPw = false; S.pw = ''; S.uid = ''; S.leaving = false;
  render();
  try { document.documentElement.style.overflow = 'hidden'; } catch (e) {}
 }
 function close() {
  if (!el) return;
  try { document.documentElement.style.overflow = ''; } catch (e) {}
  el.remove(); el = null;
 }

 window.Onboard = { open: open, close: close };
})();
