/* صفحة الترحيب + التسجيل الإبداعي لتطبيق Tayar
   - بتظهر لكل من مفيش عنده جلسة دخول (مفيش فلاج «شوهد قبل كده»)
   - أبواب الدخول (كابتن / مكتب) ظاهرة على طول في الفوتر، مش مدفونة في سلايد
   - بتجمع: الاسم الثلاثي، الرقم، المدينة (+ كلمة السر لأن الدخول بيعتمد عليها)
   - الاسم الأول بيتحفظ في profiles.name، والاسم الكامل والمدينة جوه profiles.cfg
   - بتعتمد على متغيرات index.html: sb, DEF, PH_DOMAIN, normPh, authMsg, boot */
(function () {
  'use strict';

  var SEEN = 'wl_seen_v1';
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var CITIES = ['القاهرة','الجيزة','الإسكندرية','بنها','شبرا الخيمة','6 أكتوبر','الشيخ زايد','حلوان','التجمع الخامس',
    'العاشر من رمضان','المنصورة','طنطا','الزقازيق','بورسعيد','السويس','الإسماعيلية','دمياط','دمنهور','كفر الشيخ',
    'شبين الكوم','بني سويف','الفيوم','المنيا','أسيوط','سوهاج','قنا','الأقصر','أسوان','الغردقة','مرسى مطروح'];
  var CARRIERS = { '010': ['فودافون', '#e60000'], '011': ['اتصالات', '#3fae2a'], '012': ['أورنج', '#ff7900'], '015': ['وي', '#8a3ffc'] };
  var LABELS = ['الاسم', 'اسم الأب', 'اسم الجد'];

  var el, step = 0, data, typeTimer, cityOther = false, sld = 0;

  var CSS = '\
.wl{position:fixed;inset:0;z-index:100000;display:flex;flex-direction:column;color:#f4efe9;direction:rtl;line-height:1.6;\
font-family:Tajawal,"Segoe UI",Tahoma,sans-serif;overflow:hidden;\
background:radial-gradient(120% 55% at 50% 108%,rgba(255,107,26,.42),transparent 62%),#0d1016}\
.wl *{box-sizing:border-box}\
.wl-out{opacity:0;transition:opacity .35s}\
.wl-top{display:none;align-items:center;gap:10px;padding:calc(14px + env(safe-area-inset-top,0px)) 16px 6px}\
.wl.wl-in .wl-top{display:flex}\
.wl .wl-back{flex:none;width:40px;height:40px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#fff;font-size:20px;padding:0}\
.wl-rail{position:relative;flex:1;height:36px;margin:0 16px}\
.wl-line{position:absolute;right:0;left:0;top:26px;height:3px;border-radius:3px;background:rgba(255,255,255,.16)}\
.wl-fill{position:absolute;right:0;top:26px;height:3px;border-radius:3px;background:#ff6b1a;width:0;transition:width .5s ease}\
.wl-dot{position:absolute;top:21px;width:13px;height:13px;border-radius:50%;background:#0d1016;border:2px solid rgba(255,255,255,.35);transform:translateX(50%);transition:.3s}\
.wl-dot.d{background:#ff6b1a;border-color:#ff6b1a}\
.wl-ride{position:absolute;top:-1px;font-size:22px;line-height:1;transform:translateX(50%);transition:right .5s ease}\
.wl-s{display:none;flex:1;min-height:0;flex-direction:column}\
.wl-s.on{display:flex;animation:wlIn .45s ease both}\
@keyframes wlIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}\
.wl-body{flex:1;overflow:auto;padding:calc(24px + env(safe-area-inset-top,0px)) 20px 16px;display:flex;flex-direction:column}\
.wl.wl-in .wl-body{padding-top:14px}\
.wl-foot{padding:10px 20px calc(16px + env(safe-area-inset-bottom,0px))}\
.wl-brand{font-family:Lalezar,Tajawal,sans-serif;font-size:24px;color:#ff6b1a;margin-bottom:12px}\
.wl-h1{font-family:Lalezar,Tajawal,sans-serif;font-size:clamp(34px,10.5vw,48px);line-height:1.2;margin:0 0 10px}\
.wl-p{margin:0;color:#cfc8c0;font-size:15.5px}\
.wl-demo{margin:14px 0 12px;padding:12px 16px;border-radius:18px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.13)}\
.wl-demo small{display:block;color:#b9b2aa;font-size:13px}\
.wl-tag{float:left;font-size:11px;padding:2px 9px;border-radius:99px;background:rgba(255,255,255,.12);color:#e8e2da}\
.wl-num{font-family:Lalezar,Tajawal,sans-serif;font-size:50px;line-height:1.12;color:#ffc857}\
.wl-eq{font-size:13px;color:#b9b2aa}\
.wl-ul{list-style:none;margin:4px 0 0;padding:0;display:flex;flex-direction:column;gap:9px}\
.wl-ul li{display:flex;gap:12px;align-items:center;font-size:15.5px;font-weight:700}\
.wl-ul b{flex:none;width:40px;height:40px;border-radius:12px;background:rgba(255,107,26,.18);display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:400}\
.wl-road{position:relative;height:28px;margin:0 -20px 8px;overflow:hidden}\
.wl-road::before{content:"";position:absolute;right:0;left:0;bottom:6px;height:3px;\
background:repeating-linear-gradient(90deg,rgba(255,255,255,.4) 0 18px,transparent 18px 38px);animation:wlDash 1s linear infinite}\
.wl-road span{position:absolute;right:-44px;bottom:7px;font-size:24px;line-height:1;animation:wlRide 7s linear infinite}\
@keyframes wlDash{to{background-position:-38px 0}}\
@keyframes wlRide{to{transform:translateX(-130vw)}}\
.wl .wl-cta{display:block;width:100%;border:0;border-radius:16px;padding:16px;font:800 18px Tajawal,"Segoe UI",sans-serif;color:#fff;\
background:#ff6b1a;box-shadow:0 10px 30px rgba(255,107,26,.4);transition:opacity .2s,transform .1s}\
.wl .wl-cta:active{transform:scale(.98)}\
.wl .wl-cta:disabled{opacity:.35;box-shadow:none}\
.wl .wl-link{display:block;width:100%;background:none;border:0;color:#b9b2aa;font:600 15px Tajawal,sans-serif;padding:12px 0 0}\
.wl .wl-sec{display:block;width:100%;margin-top:10px;padding:14px;border-radius:16px;border:1.5px solid rgba(255,255,255,.28);background:rgba(255,255,255,.05);color:#f4efe9;font:800 16px Tajawal,sans-serif}\
.wl-fine{text-align:center;font-size:12px;color:#8f8a84;margin-top:6px}\
.wl-slide{display:none}\
.wl-slide.on{display:block;animation:wlIn .4s ease both}\
.wl-dots{display:flex;gap:6px;justify-content:center;margin-bottom:10px}\
.wl-dots i{width:7px;height:7px;border-radius:50%;background:rgba(255,255,255,.25);transition:.25s}\
.wl-dots i.d{background:#ff6b1a;width:20px;border-radius:99px}\
.wl-role{display:flex;gap:12px;align-items:flex-start;margin-top:12px;padding:12px 14px;border-radius:16px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1)}\
.wl-role>b{flex:none;width:38px;height:38px;border-radius:12px;background:rgba(255,107,26,.18);display:flex;align-items:center;justify-content:center;font-size:18px;font-weight:800;color:#ffb08a}\
.wl-role strong{display:block;font-size:16px;margin-bottom:3px}\
.wl-role span{display:block;font-size:13.5px;color:#b9b2aa;line-height:1.65}\
.wl-eqbig{font-size:15px;color:#f4efe9;font-weight:800;background:rgba(255,107,26,.16);border:1px solid rgba(255,107,26,.35);border-radius:14px;padding:12px;text-align:center;margin:14px 0 4px}\
.wl-say{display:flex;gap:10px;align-items:flex-start;margin:4px 0 24px}\
.wl-av{flex:none;width:44px;height:44px;border-radius:50%;background:#ff6b1a;display:flex;align-items:center;justify-content:center;font-size:22px}\
.wl-bub{flex:1;min-height:58px;padding:12px 14px;border-radius:4px 18px 18px 18px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.13);font-size:20px;font-weight:800}\
.wl .wl-big{display:block;width:100%;background:transparent;border:0;border-bottom:2px solid rgba(255,255,255,.28);border-radius:0;\
color:#fff;font:800 26px Tajawal,"Segoe UI",sans-serif;padding:8px 2px;outline:0}\
.wl .wl-big:focus{border-color:#ff6b1a}\
.wl .wl-big::placeholder{color:#6f6a64;font-weight:400}\
.wl-hint{margin-top:10px;font-size:14px;color:#b9b2aa;min-height:22px}\
.wl-c3{display:flex;gap:8px;margin-top:18px}\
.wl-c3 div{flex:1;text-align:center;padding:10px 4px;min-height:46px;border-radius:12px;border:1.5px dashed rgba(255,255,255,.25);\
color:#8f8a84;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;transition:.25s}\
.wl-c3 div.f{border-style:solid;border-color:#ff6b1a;background:rgba(255,107,26,.17);color:#fff;font-weight:800;font-size:15px}\
.wl-badge{display:inline-flex;align-items:center;gap:8px;margin-top:14px;padding:6px 14px;min-height:34px;border-radius:99px;background:rgba(255,255,255,.08);font-size:14px}\
.wl-badge i{width:10px;height:10px;border-radius:50%;display:inline-block}\
.wl .wl-search{font-size:17px;padding:8px 2px;margin-bottom:6px}\
.wl-city{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}\
.wl .wl-city button{border:1.5px solid rgba(255,255,255,.2);background:rgba(255,255,255,.05);color:#f4efe9;border-radius:99px;padding:9px 15px;font:700 15px Tajawal,sans-serif}\
.wl .wl-city button.s{background:#ff6b1a;border-color:#ff6b1a;color:#fff}\
.wl-pwrow{position:relative}\
.wl .wl-eye{position:absolute;left:0;top:6px;background:none;border:0;color:#b9b2aa;font-size:20px;padding:6px}\
.wl-meter{display:flex;gap:6px;margin-top:12px}\
.wl-meter i{flex:1;height:5px;border-radius:5px;background:rgba(255,255,255,.14);transition:background .25s}\
.wl-meter i.o{background:#ffc857}\
.wl-err{margin-top:12px;color:#ff8a80;font-size:14px;min-height:20px}\
.wl-id{perspective:900px;margin:6px 0 16px}\
.wl-card{position:relative;border-radius:20px;overflow:hidden;background:linear-gradient(160deg,#1d222d,#12151c);\
border:1px solid rgba(255,255,255,.15);box-shadow:0 20px 50px rgba(0,0,0,.55);animation:wlFlip .9s cubic-bezier(.2,.8,.2,1) both}\
@keyframes wlFlip{from{transform:rotateY(90deg) scale(.9);opacity:0}to{transform:none;opacity:1}}\
.wl-ch{display:flex;justify-content:space-between;align-items:center;padding:10px 16px;background:#ff6b1a;font-family:Lalezar,Tajawal,sans-serif;font-size:19px}\
.wl-ch small{font:700 12px Tajawal,sans-serif;opacity:.9}\
.wl-cb{display:flex;gap:14px;align-items:center;padding:16px}\
.wl-pic{flex:none;width:72px;height:72px;border-radius:16px;background:rgba(255,255,255,.08);display:flex;align-items:center;justify-content:center;font-size:38px}\
.wl-cn{font-family:Lalezar,Tajawal,sans-serif;font-size:26px;line-height:1.2}\
.wl-cs{color:#b9b2aa;font-size:14px}\
.wl-bar{height:32px;margin:0 16px 14px;border-radius:6px;opacity:.7;\
background:repeating-linear-gradient(90deg,#f4efe9 0 2px,transparent 2px 5px,#f4efe9 5px 6px,transparent 6px 10px)}\
.wl-cf{position:absolute;top:34%;left:50%;font-size:22px;pointer-events:none;animation:wlCf 1.3s ease-out forwards}\
@keyframes wlCf{to{transform:translate(var(--x),var(--y)) rotate(var(--r));opacity:0}}\
@media (prefers-reduced-motion:reduce){.wl *{animation:none!important;transition:none!important}}';

  var CSS2 = '\
.wl-nav{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}\
.wl-nav .wl-dots{margin:0}\
.wl .wl-next{border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.07);color:#f4efe9;border-radius:99px;padding:8px 18px;font:700 14px Tajawal,sans-serif}\
.wl .wl-next:active{background:rgba(255,255,255,.14)}\
.wl-body{-webkit-mask-image:linear-gradient(to bottom,#000 calc(100% - 26px),transparent);mask-image:linear-gradient(to bottom,#000 calc(100% - 26px),transparent)}\
.wl .wl-login{display:block;width:100%;margin-top:10px;padding:12px;border-radius:14px;\
border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.05);color:#f4efe9;font:700 14.5px Tajawal,"Segoe UI",sans-serif}\
.wl .wl-login:active{background:rgba(255,255,255,.11)}\
.wl-foot .wl-fine{font-size:10.5px;margin-top:7px;line-height:1.5}\
@media (max-height:720px){.wl .wl-cta{padding:12px;font-size:16px}.wl .wl-sec{padding:10px;font-size:14.5px;margin-top:8px}.wl .wl-login{padding:9px;font-size:13px;margin-top:8px}.wl-nav{margin-bottom:8px}.wl .wl-next{padding:6px 14px;font-size:12.5px}.wl-foot{padding:8px 18px calc(10px + env(safe-area-inset-bottom,0px))}.wl-foot .wl-fine{font-size:9.5px;margin-top:4px}.wl-h1{font-size:clamp(26px,8vw,34px)!important}.wl-demo{margin:10px 0 8px}.wl-num{font-size:44px}}';



  function $(i) { return document.getElementById(i); }
  function words(v) { return String(v || '').trim().split(/\s+/).filter(Boolean); }
  function digits(v) { return String(v || '').replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/\D/g, ''); }
  function phoneNorm(v) {
    if (window.normPh) return window.normPh(v);
    var d = digits(v); return /^01[0125]\d{8}$/.test(d) ? d : '';
  }
  function nameOk(v) {
    var w = words(v);
    return w.length >= 3 && w.every(function (x) { return x.length >= 2; }) && /^[\u0600-\u06FFa-zA-Z\s]+$/.test(v);
  }
  function first() { return words(data.name)[0] || ''; }

  function build() {
    var d = document.createElement('div');
    d.className = 'wl'; d.id = 'wl'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
    d.innerHTML =
      '<div class="wl-top"><button class="wl-back" data-a="back" aria-label="رجوع">→</button>' +
      '<div class="wl-rail"><div class="wl-line"></div><div class="wl-fill" id="wlFill"></div>' +
      '<i class="wl-dot" style="right:0"></i><i class="wl-dot" style="right:33.33%"></i><i class="wl-dot" style="right:66.66%"></i><i class="wl-dot" style="right:100%"></i>' +
      '<span class="wl-ride" id="wlRide">🛵</span></div></div>' +

      /* 0: الترحيب — شرح المنظومة كاملة */
      '<section class="wl-s on" data-s="0"><div class="wl-body" id="wlDeck">' +

      '<div class="wl-slide on" data-sl="0">' +
      '<div class="wl-brand">🛵 Tayar</div>' +
      '<div class="wl-h1" style="font-size:clamp(28px,8.8vw,40px)">خلّص شفتك وانت عارف كسبت كام.</div>' +
      '<p class="wl-p">دفتر الكابتن الذكي: بيسجّل أوردراتك وساعات شغلك، وبيحسب صافي مكسبك لوحده: الشحن + التيبس − العمولة. من غير ورقة ولا قلم ولا آلة حاسبة.</p>' +
      '<div class="wl-demo"><span class="wl-tag">مثال توضيحي</span><small>صافي مكسبك النهارده</small>' +
      '<div class="wl-num"><span id="wlNum">0</span> ج</div><div class="wl-eq">شحن 560 + تيبس 45 − عمولة 120</div></div>' +
      '<ul class="wl-ul">' +
      '<li><b>💰</b>صافي مكسبك بعد العمولة في رقم واحد</li>' +
      '<li><b>⏱</b>شفتك ومكسب الساعة بيتحسبوا لوحدهم</li>' +
      '<li><b>🎁</b>التيبس متسجّل: إجماليه وأعلى تيبس</li>' +
      '<li><b>📞</b>اتصال وواتساب للعميل بضغطة</li>' +
      '</ul></div>' +

      '<div class="wl-slide" data-sl="1">' +
      '<div class="wl-brand">🛵 Tayar</div>' +
      '<div class="wl-h1" style="font-size:clamp(27px,8.5vw,36px)">منظومة كاملة، مش دفتر وبس.</div>' +
      '<p class="wl-p">تلات أبواب، وكل واحد بيدخل من بابه:</p>' +
      '<div class="wl-role"><b>🛵</b><div><strong>الكابتن</strong><span>بيسجّل أوردراته وشفتاته، وبيعرف صافي مكسبه لحظة بلحظة، ويقدر يربط حسابه بمكتب بكود دعوة.</span></div></div>' +
      '<div class="wl-role"><b>🏪</b><div><strong>المكتب أو المطعم</strong><span>لوحة إدارة بتشوف كباتنها وأوردراتهم وأرباحهم، وبتعمل أكواد دعوة للكباتن.</span></div></div>' +
      '<div class="wl-role"><b>👑</b><div><strong>مالك المنصة</strong><span>صفحة واحدة بيدير بيها كل المكاتب والاشتراكات والحسابات.</span></div></div>' +
      '<p class="wl-p" style="margin-top:14px">البيانات بتوصل للمكتب أول بأول، والكابتن المستقل شغال عادي من غير أي كود.</p></div>' +

      '<div class="wl-slide" data-sl="2">' +
      '<div class="wl-brand">🛵 Tayar</div>' +
      '<div class="wl-h1" style="font-size:clamp(27px,8.5vw,36px)">بتشتغل لوحدك ولا مع مكتب؟</div>' +
      '<div class="wl-role"><b>1</b><div><strong>كابتن مستقل</strong><span>سجّل وابدأ على طول، من غير كود ولا مكتب.</span></div></div>' +
      '<div class="wl-role"><b>2</b><div><strong>كابتن مع مكتب</strong><span>المكتب بيديك كود زي TYR-8KQ4MZ. بعد ما تعمل حسابك، افتح ⚙️ ← «اربط حسابي بمكتب» واكتب الكود، وأوردراتك تظهر للمكتب.</span></div></div>' +
      '<div class="wl-role"><b>3</b><div><strong>صاحب مكتب أو مطعم</strong><span>بتعمل مكتبك من لوحة المكتب، وبتاخد كود الدعوة وتبعته للكباتن. الكود ممكن يكون بحد استخدامات أو بتاريخ انتهاء.</span></div></div>' +
      '<p class="wl-p" style="margin-top:14px">فك الربط في أي وقت، وأوردراتك القديمة بتفضل معاك.</p></div>' +

      '<div class="wl-slide" data-sl="3">' +
      '<div class="wl-brand">🛵 Tayar</div>' +
      '<div class="wl-h1" style="font-size:clamp(27px,8.5vw,36px)">إزاي بنحسب مكسبك؟</div>' +
      '<div class="wl-eqbig">صافي مكسبك = الشحن + التيبس − العمولة</div>' +
      '<ul class="wl-ul">' +
      '<li><b>💼</b>العمولة بتحددها الجهة اللي بتشتغل معاها: نسبة من الشحن أو من سعر الطلب، أو مبلغ ثابت لكل أوردر</li>' +
      '<li><b>🔒</b>بتتسجل على كل أوردر وقت إضافته، فتغيير الإعدادات مش بيغيّر الأوردرات القديمة</li>' +
      '<li><b>⏱</b>ساعات الشغل ومكسب الساعة بيتحسبوا من الشفتات لوحدهم</li>' +
      '<li><b>🎁</b>التيبس بيتسجل مع كل أوردر، وبيظهر إجماليه ومتوسطه وأعلى تيبس</li>' +
      '</ul>' +
      '<p class="wl-p" style="margin-top:14px">كل ده بيتحفظ على حسابك، فبتلاقيه على أي موبايل.</p></div>' +

      '</div><div class="wl-foot">' +
      '<div class="wl-nav"><button class="wl-next" data-a="snext" id="wlSNext" type="button">التالي ←</button>' +
      '<div class="wl-dots" id="wlDots"></div></div>' +
      '<div id="wlRoles">' +
      '<button class="wl-cta" data-a="start" type="button">أنا كابتن، ابدأ رحلتك 🛵</button>' +
      '<button class="wl-sec" data-role="office" type="button">🏪 أنا صاحب مكتب أو مطعم</button></div>' +
      '<button class="wl-login" data-a="have" type="button">عندي حساب، تسجيل الدخول</button>' +
      '<div class="wl-fine">بياناتك على حسابك، وبتفتحها من أي موبايل.</div>' +
      '<div class="wl-fine" style="margin-top:2px">تم تطوير Tayar بواسطة شركة العبد للبرمجيات</div></div></section>' +

      /* 1: الاسم */
      sec(1, 'wlName', 'text', 'اكتب اسمك هنا', 'التالي',
        '<div class="wl-c3" id="wlC3"><div>الاسم</div><div>اسم الأب</div><div>اسم الجد</div></div>',
        'اسمك الثلاثي: الاسم + اسم الأب + اسم الجد', 'name') +

      /* 2: الرقم */
      sec(2, 'wlPhone', 'tel', '01xxxxxxxxx', 'التالي',
        '<div id="wlBadge"></div>', 'هو اللي هتدخل بيه التطبيق', 'tel') +

      /* 3: المدينة */
      '<section class="wl-s" data-s="3"><div class="wl-body">' + say() +
      '<input class="wl-big wl-search" id="wlSearch" type="text" placeholder="ابحث عن مدينتك" autocomplete="off" aria-label="بحث عن المدينة">' +
      '<div class="wl-city" id="wlCity"></div>' +
      '<input class="wl-big" id="wlOther" type="text" placeholder="اكتب اسم مدينتك" style="display:none;margin-top:14px" autocomplete="address-level2">' +
      '</div><div class="wl-foot"><button class="wl-cta" data-a="next" disabled>التالي</button></div></section>' +

      /* 4: كلمة السر */
      '<section class="wl-s" data-s="4"><div class="wl-body">' + say() +
      '<div class="wl-pwrow"><input class="wl-big" id="wlPw" type="password" dir="ltr" placeholder="كلمة السر" autocomplete="new-password" aria-label="كلمة السر">' +
      '<button class="wl-eye" data-a="eye" type="button" aria-label="إظهار كلمة السر">👁</button></div>' +
      '<div class="wl-meter" id="wlMeter"><i></i><i></i><i></i></div>' +
      '<div class="wl-hint" id="wlPwHint">٦ حروف أو أرقام على الأقل. متقولهاش لحد.</div>' +
      '<div class="wl-err" id="wlErr"></div>' +
      '</div><div class="wl-foot"><button class="wl-cta" data-a="next" disabled>اعمل حسابي 🏁</button>' +
      '<button class="wl-link" data-a="have2" id="wlHave2" style="display:none">الرقم ده مسجل، ادخل بحسابك</button></div></section>' +

      /* 5: الكارنيه */
      '<section class="wl-s" data-s="5"><div class="wl-body">' +
      '<div class="wl-h1" id="wlWelcome" style="font-size:clamp(30px,9vw,40px)"></div>' +
      '<div class="wl-id"><div class="wl-card"><div class="wl-ch"><span>🛵 Tayar</span><small>كارنيه كابتن</small></div>' +
      '<div class="wl-cb"><div class="wl-pic">🧑‍🔧</div><div><div class="wl-cn" id="wlCardName"></div>' +
      '<div class="wl-cs" id="wlCardCity"></div><div class="wl-cs" id="wlCardPhone" dir="ltr" style="text-align:right"></div></div></div>' +
      '<div class="wl-bar"></div><div class="wl-cs" style="padding:0 16px 14px" id="wlCardDate"></div></div></div>' +
      '<p class="wl-p">حسابك جاهز. أول خطوة جوه التطبيق: اضغط «ابدأ الشفت» وسجّل أول أوردر. ولو بتشتغل مع مكتب، اربط حسابك بكود الدعوة من ⚙️ ← «اربط حسابي بمكتب».</p></div>' +
      '<div class="wl-foot"><button class="wl-cta" data-a="enter">ادخل واشتغل 🚀</button></div></section>';
    return d;
  }

  function say() { return '<div class="wl-say"><div class="wl-av">🛵</div><div class="wl-bub"></div></div>'; }

  function showSld(k) {
    sld = Math.max(0, Math.min(3, k));
    el.querySelectorAll('.wl-slide').forEach(function (s) {
      s.classList.toggle('on', +s.getAttribute('data-sl') === sld);
    });
    var dt = '';
    for (var i = 0; i < 4; i++) dt += '<i class="' + (i === sld ? 'd' : '') + '" data-dot="' + i + '"></i>';
    if ($('wlDots')) $
('wlDots').innerHTML = dt;
    if ($('wlSNext')) $('wlSNext').style.display = sld < 3 ? 'inline-block' : 'none';
    var b = el.querySelector('.wl-body'); if (b) b.scrollTop = 0;
  }

  function sec(n, id, type, ph, btn, extra, hint, ac) {
    return '<section class="wl-s" data-s="' + n + '"><div class="wl-body">' + say() +
      '<input class="wl-big" id="' + id + 
'" type="' + type + '" placeholder="' + ph + '" autocomplete="' + ac + '"' +
      (type === 'tel' ? ' dir="ltr" inputmode="tel" maxlength="16"' : '') + ' aria-label="' + ph + '">' +
      extra + '<div class="wl-hint" id="' + id + 'H">' + hint + '</div></div>' +
      '<div class="wl-foot"><button class="wl-cta" data-a="next" disabled>' + btn + '</button></div></section>';
  }

  function typeText(node, text) {
    clearInterval(typeTimer);
    if (!node) return;
    if (RM) { node.textContent = text; 
return; }
    node.textContent = ''; var i = 0;
    typeTimer = setInterval(function () {
      node.textContent = text.slice(0, ++i);
      if (i >= text.length) clearInterval(typeTimer);
    }, 24);
  }

  function countUp() {
    var node = $('wlNum'); if (!node) return;
    var target = 485;
    if (RM) { node.textContent = target; return; }
    var t0 = null;
    (function f(t) {
      if (!$('wlNum')) return;
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / 1500);
      node.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(f);
    })(performance.now());
  }

  function valid() {
    if (step === 1) return nameOk(data.name);
    if (step === 2) return !!phoneNorm(data.phone);
    if (step === 3) return words(data.city).length > 0;
    if (step === 4) return data.pw.length >= 6;
    return true;
  }
  function refresh() {
    var b = el.querySelector('.wl-s.on .wl-cta');
    if (b && b.getAttribute('data-a') === 'next') b.disabled = !valid();
  }

  function track() {
    var p = Math.max(0, Math.min(3, step - 1)), pct = p * 33.33;
    $('wlRide').style.right = pct + '%';
    $('wlFill').style.width = pct + '%';
    el.querySelectorAll('.wl-dot').forEach(function (d, i) { d.classList.toggle('d', i <= p && step >= 1); });
  }

  function talk(n) {
    var f = first();
    var T = {
      1: 'أهلاً يا كابتن 👋 خلينا نتعرف. اسمك إيه؟',
      2: 'تشرفنا يا ' + f + '! 🤝 رقم موبايلك إيه؟',
      3: f + '، بتلف في أنهي مدينة؟ 🗺',
      4: 'آخر محطة! 🔐 اختار كلمة سر تقفل بيها حسابك.'
    };
    typeText(el.querySelector('.wl-s.on .wl-bub'), T[n]);
  }

  function go(n) {
    step = n;
    el.querySelectorAll('.wl-s').forEach(function (s) { s.classList.toggle('on', +s.getAttribute('data-s') === n); });
    el.classList.toggle('wl-in', n >= 1 && n <= 4);
    track();
    if (n === 0) { countUp(); showSld(0); }
    if (n >= 1 && n <= 4) {
      talk(n);
      var f = { 1: 'wlName', 2: 
'wlPhone', 4: 'wlPw' }[n];
      if (f) setTimeout(function () { var i = $(f); if (i) i.focus(); }, 380);
    }
    if (n === 3) renderCities();
    if (n === 5) success();
    refresh();
  }

  function renderCities() {
    var q = ($('wlSearch').value || '').trim();
    var list = CITIES.filter(function (c) { return !q || c.indexOf(q) > -1; });
    $('wlCity').innerHTML = list.map(function (c) {
      return '<button type="button" data-c="' + c + '" class="' + (data.city 
=== c && !cityOther ? 's' : '') + '">' + c + '</button>';
    }).join('') + '<button type="button" data-c="__other" class="' + (cityOther ? 's' : '') + '">مدينة تانية ✍️</button>';
  }

  function onInput(e) {
    var id = e.target.id;
    if (id === 'wlName') {
      data.name = e.target.value;
      var w = words(data.name), kids = $('wlC3').children;
      for (var i = 0; i < 3; i++) {
        kids[i].textContent = w[i] || LABELS[i];
        kids[i].classList.toggle('f', !!
w[i]);
      }
      $('wlNameH').textContent = w.length === 0 ? 'اسمك الثلاثي: الاسم + اسم الأب + اسم الجد'
        : w.length === 1 ? 'كمّل: اسم الأب'
        : w.length === 2 ? 'وكمان اسم الجد'
        : nameOk(data.name) ? 'تمام ✅' : 'اكتب الاسم بحروف عربي أو إنجليزي بس';
    } else if (id === 'wlPhone') {
      data.phone = e.target.value;
      var d = digits(data.phone), c = d.length >= 3 ? CARRIERS[d.slice(0, 3)] : null;
      $('wlBadge').innerHTML = c ? '<span class="wl-badge"><i style="background:' + c[1] + '"></i>' 
+ c[0] + '</span>'
        : (d.length >= 3 ? '<span class="wl-badge">مش رقم موبايل مصري</span>' : '');
      $('wlPhoneH').textContent = phoneNorm(data.phone) ? 'رقم تمام ✅' : 'هو اللي هتدخل بيه التطبيق';
    } else if (id === 'wlSearch') {
      renderCities();
    } else if (id === 'wlOther') {
      data.city = e.target.value.trim();
    } else if (id === 'wlPw') {
      data.pw = e.target.value;
      var s = data.pw.length >= 6 ? 1 : 0;
      if (data.pw.length >= 8) s++;
      if (data.pw.length >= 8 && /\d/.test(data.pw) && /[^\d]/.test(data.pw)) s++;
      el.querySelectorAll('#wlMeter i').forEach(function (b, i) { b.classList.toggle('o', i < s); });
      $('wlErr').textContent = ''; $('wlHave2').style.display = 'none';
    }
    refresh();
  }

  async function submit() {
    var btn = el.querySelector('.wl-s.on .wl-cta'), err = $('wlErr');
    var ph = phoneNorm(data.phone);
    btn.disabled = true; btn.textContent = 'بنجهّز كارنيهك...'; 
err.textContent = '';
    try {
      var email = ph + '@' + (window.PH_DOMAIN || 'phone.tayar.app');
      var r = await sb.auth.signUp({ email: email, password: data.pw });
      if (r.error) {
        var m = String(r.error.message || '');
        err.textContent = window.authMsg ? authMsg(m) : m;
        if (/already (been )?registered/i.test(m)) $('wlHave2').style.display = 'block';
        btn.disabled = false; btn.textContent = 'اعمل حسابي 🏁'; 
return;
      }
      if (!r.data.session) {
        err.textContent = 'الحساب اتعمل لكن Supabase لسه طالب تأكيد: اقفل Confirm email من إعدادات Authentication وبعدين سجّل دخول.';
        btn.disabled = false; btn.textContent = 'اعمل حسابي 🏁'; return;
      }
      var cfg2 = Object.assign({}, window.DEF || {}, { city: data.city.trim(), full_name: words(data.name).join(' ') });
      var pr = await sb.from('profiles').upsert({
        user_id: r.data.session.user.id, 
name: first(), photo: '', logo: '', cfg: cfg2, updated_at: new Date().toISOString()
      });
      if (pr.error) console.error(pr.error);
      go(5);
    } catch (e) {
      console.error(e);
      err.textContent = 'حصلت مشكلة في الاتصال، جرّب تاني.';
      btn.disabled = false; btn.textContent = 'اعمل حسابي 🏁';
    }
  }

  function success() {
    $('wlWelcome').textContent = 'أهلاً بيك يا كابتن ' + first() + ' 🎉';
    $('wlCardName').textContent = words(data.name).join(' ');
    $('wlCardCity').textContent = '📍 ' + data.city.trim();
    $('wlCardPhone').textContent = '📞 ' + phoneNorm(data.phone);
    $('wlCardDate').textContent = 'كابتن من ' + new Date().toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
    if (RM) return;
    var host = el.querySelector('.wl-card'), em = ['🎉', '⭐', '🛵', '✨', '🎁', '💰'];
    for (var i = 0; i < 18; i++) {
      var s = 
document.createElement('span'), a = Math.random() * Math.PI * 2, dist = 90 + Math.random() * 140;
      s.className = 'wl-cf'; s.textContent = em[i % em.length];
      s.style.setProperty('--x', Math.cos(a) * dist + 'px');
      s.style.setProperty('--y', Math.sin(a) * dist - 40 + 'px');
      s.style.setProperty('--r', (Math.random() * 360 - 180) + 'deg');
      s.style.animationDelay = (0.5 + Math.random() * .3) + 's';
      host.appendChild(s);
    }
  }

  function close() {
    if (!el) return;
    var e = el; el = null;
    e.classList.add('wl-out');
    setTimeout(function () { e.remove(); }, 380);
  }
  function showLogin() { var lg = $('lg'); if (lg) lg.classList.add('on'); }
  function seen() { try { localStorage.setItem(SEEN, '1'); } catch (e) {} }

  function onClick(e) {
    var dt2 = e.target.closest('[data-dot]');
    if (dt2) { showSld(+dt2.getAttribute('data-dot')); return; }
    var c = e.target.closest('[data-c]');
    if (c) {
      var v = c.getAttribute('data-c');
      if (v === '__other') {
        cityOther = true; data.city = ($
('wlOther').value || '').trim();
        $('wlOther').style.display = 'block'; $('wlOther').focus();
      } else {
        cityOther = false; data.city = v; $('wlOther').style.display = 'none';
      }
      renderCities(); refresh(); return;
    }
    var rl = e.target.closest('[data-role]');
    if (rl) {
      if (rl.getAttribute('data-role') === 'office') { seen(); location.href = 'admin.html'; }
      return;
    }
    var b = e.target.closest('[data-a]'); 
if (!b) return;
    var a = b.getAttribute('data-a');
    if (a === 'snext') { showSld(sld + 1); return; }
    if (a === 'start') go(1);
    else if (a === 'back') go(Math.max(0, step - 1));
    else if (a === 'next') { if (!valid()) return; step === 4 ? submit() : go(step + 1); }
    else if (a === 'have') { seen(); showLogin(); close(); }
    else if (a === 'have2') {
      var em = $('em'); if (em) em.value = phoneNorm(data.phone);
      seen(); showLogin(); close();
    }
    else if (a === 'eye') {
      var i = $('wlPw'), h = i.type === 'password';
      i.type = h ? 'text' : 'password'; b.textContent = h ? '🙈' : '👁';
    }
    else if (a === 'enter') { seen(); close(); if (window.boot) window.boot(); }
  }

  function open(startStep) {
    var old = $('wl');
    if (old) { if (old.classList.contains('wl-out')) old.remove(); else return; }
    if (!$('wl-css')) {
      var st = document.createElement('style'); st.id = 'wl-css'; st.textContent = CSS + CSS2; document.head.appendChild(st);
      var lk = document.createElement('link'); lk.rel = 'stylesheet';
      lk.href = 'https://fonts.googleapis.com/css2?family=Lalezar&family=Tajawal:wght@400;700;800&display=swap';
      document.head.appendChild(lk);
    }
    data = { name: '', phone: '', city: '', pw: '' }; cityOther = false;
    el = build();
    document.body.appendChild(el);
    el.addEventListener('click', onClick);
    el.addEventListener('input', onInput);
    el.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
      var b = el.querySelector('.wl-s.on .wl-cta');
      if (b && !b.disabled) b.click();
    });
    var tx = 0;
    el.addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; }, { passive: true });
    el.addEventListener('touchend', function (e) {
      if (step !== 0) return;
      var dx = 
e.changedTouches[0].clientX - tx;
      if (Math.abs(dx) < 55) return;
      showSld(sld + (dx > 0 ? -1 : 1));
    }, { passive: true });
    go(startStep || 0);
  }

  function maybeShow() {
    open(0);
  }

  function init() {
    var su = $('su');
    if (su) su.onclick = function () { var lg = $('lg'); if (lg) lg.classList.remove('on'); open(1); };
    var settled = false;
    var guard = setTimeout(function () { if (!settled) { settled = true; open(0); } }, 4000);
    /* مفيش بوابة «شوهد قبل كده»: أي حد من غير جلسة دخول بيبدأ من الترحيب */
    if (window.sb && sb.auth) {
      sb.auth.getSession().then(function (r) {
        settled = true; clearTimeout(guard);
        if (r && r.data && !r.data.session) open(0);
      }).catch(function () { settled = true; clearTimeout(guard); open(0); });
    } else { settled = true; clearTimeout(guard); open(0); }
  }

  window.Welcome = { open: open, maybeShow: maybeShow, close: close };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();


/* ================== رسالة ترحيب للكابتن أول ما يفتح التطبيق ==================
   إضافة فقط في آخر الملف، مش بتغيّر أي حاجة في welcome.js اللي فوق.
   - بتظهر جوه الصفحة تحت الهيدر (مش نافذة، ومش بتوقف الشغل).
   - بتقفل لوحدها بعد ٦ ثواني، أو بالضغط عليها أو على ✕.
   - بتستنى «جولة التعريف» تخلص لو شغالة، ومش بتظهر إلا للكابتن المسجّل دخول.
   - بتظهر مرة واحدة في كل مرة يفتح التطبيق.
   - عايزها أول مرة لكل حساب بس؟ خلي EVERY_OPEN = false.
   - مفيش أي تعديل مطلوب في index.html. */
(function () {
  'use strict';

  var EVERY_OPEN = true;   /* true = كل مرة يفتح التطبيق | false = أول مرة لكل حساب بس */
  var HOLD = 6000;         /* مدة ظهور الرسالة (ميلي ثانية) */
  var KEY = 'ty_hi_v1';

  function captainApp() {
    return !!(document.getElementById('shb') && document.getElementById('add'));
  }
  function busy() {
    if (document.getElementById('wl')) return true;                       /* شاشة الترحيب/التسجيل مفتوحة */
    if (document.querySelector('.tour-block')) return true;               /* جولة التعريف شغالة */
    var b = document.getElementById('boot');
    if (b && b.classList.contains('on')) return true;                      /* لسه بيجهّز الحساب */
    return false;
  }
  function firstName() {
    var v = (window.prof && window.prof.name) ? String(window.prof.name).trim() : '';
    return v ? v.split(/\s+/)[0] : '';
  }
  function isNew() {
    var o = window.orders, s = window.shifts;
    var oc = (o && o.length) || 0, sc = (s && s.length) || 0;
    return oc === 0 && sc === 0;
  }
  function style() {
    if (document.getElementById('ty-hi-css')) return;
    var st = document.createElement('style');
    st.id = 'ty-hi-css';
    st.textContent =
      '.ty-hi{display:flex;gap:10px;align-items:flex-start;margin:4px 16px 10px;padding:11px 12px;border-radius:16px;' +
      'background:linear-gradient(135deg,rgba(255,107,26,.10),rgba(255,107,26,.02)),var(--card,#fff);' +
      'border:1px solid var(--br,#e5e7eb);border-right:4px solid var(--pr,#ff6b1a);' +
      'box-shadow:0 6px 18px rgba(17,24,39,.07);overflow:hidden;direction:rtl;cursor:pointer;' +
      'transition:height .3s ease,opacity .25s ease,padding .3s ease,margin .3s ease;' +
      'animation:tyHiIn .45s cubic-bezier(.2,.8,.2,1) both}' +
      '@keyframes tyHiIn{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:none}}' +
      '.ty-hi-i{flex:none;width:34px;height:34px;border-radius:11px;background:var(--pr,#ff6b1a);color:#fff;' +
      'display:flex;align-items:center;justify-content:center;font-size:17px;line-height:1}' +
      '.ty-hi-t{flex:1;min-width:0;font-family:Tajawal,"Segoe UI",Tahoma,sans-serif}' +
      '.ty-hi-t b{display:block;font-size:14.5px;color:var(--tx,#1b1f27);line-height:1.5;font-weight:800}' +
      '.ty-hi-t span{display:block;font-size:12.5px;color:var(--mu,#6b7280);line-height:1.65;margin-top:2px}' +
      '.ty-hi-x{flex:none;background:none;border:0;color:var(--mu,#6b7280);font-size:13px;padding:3px 5px;' +
      'line-height:1;font-family:inherit}' +
      '@media (prefers-reduced-motion:reduce){.ty-hi{animation:none}}';
    document.head.appendChild(st);
  }
  function hide(el) {
    if (!el || el.getAttribute('data-out')) return;
    el.setAttribute('data-out', '1');
    el.style.height = el.offsetHeight + 'px';
    requestAnimationFrame(function () {
      el.style.height = '0px';
      el.style.opacity = '0';
      el.style.paddingTop = '0';
      el.style.paddingBottom = '0';
      el.style.marginTop = '0';
      el.style.marginBottom = '0';
      el.style.borderTopWidth = '0';
      el.style.borderBottomWidth = '0';
    });
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 420);
  }
  var done = false;
  function show() {
    if (done || !captainApp() || busy() || !window.uid || document.getElementById('ty-hi')) return;
    var k = KEY + ':' + (window.uid || '');
    if (!EVERY_OPEN) {
      var seen = false;
      try { seen = !!window.localStorage.getItem(k); } catch (e) {}
      if (seen) { done = true; return; }
      try { window.localStorage.setItem(k, '1'); } catch (e) {}
    }
    done = true;

    var n = firstName(), fresh = isNew();
    style();
    var el = document.createElement('div');
    el.className = 'ty-hi';
    el.id = 'ty-hi';
    el.setAttribute('role', 'status');
    el.setAttribute('dir', 'rtl');
    el.innerHTML =
      '<span class="ty-hi-i">🛵</span>' +
      '<div class="ty-hi-t"><b>أهلاً بيك يا كابتن' + (n ? ' ' + n : '') + ' 👋</b>' +
      '<span>' + (fresh
        ? 'أول خطوة: اضغط «ابدأ الشفت» وسجّل أول أوردر، وصافي مكسبك يتحسب لوحده.'
        : 'نوّرت تاني. متنساش تسجّل أوردراتك عشان مكسبك يفضل مظبوط.') + '</span></div>' +
      '<button class="ty-hi-x" type="button" aria-label="إغلاق">✕</button>';
    var hd = document.querySelector('header');
    if (hd && hd.parentNode) hd.parentNode.insertBefore(el, hd.nextSibling);
    else document.body.insertBefore(el, document.body.firstChild);
    el.addEventListener('click', function () { hide(el); });
    setTimeout(function () { hide(el); }, HOLD);
  }

  var tries = 0;
  function tick() {
    show();
    if (document.getElementById('ty-hi') || ++tries > 400) {
      clearInterval(timer);
    }
  }
  var timer = setInterval(tick, 800);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tick);
  else tick();
})();
