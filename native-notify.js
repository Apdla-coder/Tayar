/* إشعارات أندرويد الأصلية (بتشتغل جوه الـ APK بس، والمتصفح مش بيتأثر) */
(function(){
 var C=window.Capacitor;
 if(!C||!C.isNativePlatform||!C.isNativePlatform())return;
 var LN=C.Plugins&&C.Plugins.LocalNotifications;
 if(!LN)return;
 /* مدة تنبيه الأوردر المتأخر بتتغير من الإعدادات (الافتراضي ١٥ دقيقة) */
 var REMIND_MS=8*60*60*1000;      /* تذكير فتح شيفت جديد بعد انتهاء الشيفت بـ ٨ ساعات */
 var REMIND_ID=21;                  /* لازم بين 14 و 999 */
 var ok=false,busy=false,cnt=0;
 /* نغمة طيّار لقناة الإشعارات المحلية: بنعمل القناة بس لو الملف موجود في الـAPK (نسخة جديدة)،
    عشان الأجهزة على APK قديم ميتحولش إشعارها لصامت */
 var BRAND=false;
 try{if(window.TayarNative&&TayarNative.brandSound)BRAND=!!TayarNative.brandSound()}catch(e){}
 var CH=BRAND?'tayar_chime':'tayar';
 function NS(){var d={on:true,late:15,long:true,again:true};try{var s=JSON.parse(localStorage.getItem('tayar_ntf')||'{}');for(var k in s)d[k]=s[k]}catch(e){}d.late=+d.late||15;return d}
 function oid(id){return 1000+(id%2000000000)}
 async function perm(ask){
  try{
   var p=await LN.checkPermissions();
   if(p.display!=='granted'&&ask)p=await LN.requestPermissions();
   var g=p.display==='granted';
   if(g&&!ok){var copt={id:CH,name:'تنبيهات طيّار',importance:4,vibration:true,visibility:1};if(BRAND)copt.sound='tayar_chime';await LN.createChannel(copt)}
   ok=g;
  }catch(e){}
  return ok}
 function now(t,b,id){try{LN.schedule({notifications:[{id:id,title:t,body:b,schedule:{at:new Date(Date.now()+800)},channelId:CH}]})}catch(e){}}
 function remind(){if(!NS().again)return;try{LN.schedule({notifications:[{id:REMIND_ID,title:'☀️ جاهز تفتح شيفت النهاردة؟',body:'عدّى '+(REMIND_MS/36e5)+' ساعات من آخر شيفت. افتح شيفت جديد وابدأ تكسب 💪',schedule:{at:new Date(Date.now()+REMIND_MS),allowWhileIdle:true},channelId:CH}]})}catch(e){}}
 window.ntf=function(t,b,tag){if(tag==='end'&&ok&&NS().on){now(t,b,20);remind()}};
 window.ntfRemind=function(){try{if(ok&&NS().on)remind()}catch(e){}};
 async function sync(){
  if(busy)return;
  if(!ok&&!(await perm(false)))return;
  busy=true;
  try{
   var S=NS(),LATE=S.late*60000;
   if(!S.on){var p0=(await LN.getPending()).notifications||[],d0=[];p0.forEach(function(n){if(n.id>13)d0.push({id:n.id})});if(d0.length)await LN.cancel({notifications:d0});busy=false;return}
   var t=Date.now(),want={},s=null,ords=[];
   try{if(typeof window.TAYAR_NN_CTX==='function'){var c=window.TAYAR_NN_CTX()||{};s=c.shift||null;ords=c.orders||[]}}catch(e){}
   if(!s&&typeof uid!=='undefined'&&uid&&typeof act==='function')s=act();
   if(s&&!ords.length){try{ords=(typeof orders!=='undefined'&&orders)||[]}catch(e){}}
   if(s){
    if(S.long)for(var k=1;k<=3;k++){var at=s.start_ts+k*144e5;if(at>t)want[10+k]={t:'🛵 الشفت لسه شغال',b:'بقاله '+(k*4)+' ساعات، لو خلصت إنهيه',at:at}}
    var seen={};try{seen=JSON.parse(localStorage.getItem('nn2')||'{}')}catch(e){}
    ords.forEach(function(o){
     if(o.shift_id!==s.id||o.done||o.cancelled)return;
     var at=o.ts+LATE,id=oid(o.id);
     if(at>t){want[id]={t:'📦 أوردر لسه ماتسلمش',b:o.addr||o.phone,at:at};seen[o.id]=1}
     else if(!seen[o.id]){seen[o.id]=1;now('📦 أوردر لسه ماتسلمش',o.addr||o.phone,100+(cnt++%800))}
    });
    try{localStorage.setItem('nn2',JSON.stringify(seen))}catch(e){}
   }
   var pend=(await LN.getPending()).notifications||[],have={},drop=[];
   var lastLate=localStorage.getItem('nn_late');
   if(lastLate!==String(S.late)){pend.forEach(function(n){if(n.id>=1000)drop.push({id:n.id})});pend=pend.filter(function(n){return n.id<1000});try{localStorage.setItem('nn_late',String(S.late))}catch(e){}}
   pend.forEach(function(n){if(n.id===REMIND_ID&&s){drop.push({id:n.id});return}if(n.id>13&&n.id<1000)return;have[n.id]=1;if(!want[n.id])drop.push({id:n.id})});
   if(drop.length)await LN.cancel({notifications:drop});
   var DAILY=[
    ['صباح الفل يا كابتن 🛵','الشارع مستنيك، افتح شفتك وابدأ تكسب'],
    ['يوم جديد وفرصة جديدة 💪','شغّل التطبيق وافتح شفتك، وخلّي طيّار يحسب مكسبك'],
    ['قهوتك وشفتك ولا يهمك ☕','ابدأ النهاردة صح، وسجّل كل أوردر من أوله'],
    ['النهاردة أحسن من إمبارح 🌞','الدنيا لسه بكره والمكسب مستني، يلا بينا'],
    ['خلّي النهاردة رقم قياسي 🏆','كل أوردر زيادة بيقرّبك من هدفك. افتح الشفت'],
    ['التيبس بيحب الكابتن النشيط 🎁','النشاط من بدري بيبان في آخر اليوم'],
    ['مكسبك بيتحسب من دلوقتي 📊','الكابتن اللي بيسجّل أوردراته بيعرف مكسبه الحقيقي'],
    ['خطوة بخطوة والمحفظة بتكبر 💰','افتح شفتك وابدأ يومك'],
    ['يلا يا بطل 🛵','أوردرات النهاردة مستنياك، وفلوسها في جيبك'],
    ['أسبوعك بيتحسب من النهاردة 📈','ابدأ قوي من أول يوم'],
    ['افتخر بشغلك 🧡','كل أوردر بيوصّل حاجة حلوة لحد. يومك سعيد'],
    ['الشارع مليان فرص 🚀','افتح شفتك قبل الزحمة ما تبدأ'],
    ['انت بتعملها كل يوم 👏','مين قال التوصيل صعب؟ يلا نكمل'],
    ['ابدأ بدري وكسبك أكبر ⏰','أول الأوردرات بتفتح يومك كله']];
   var b0=new Date();b0.setHours(9,0,0,0);if(b0.getTime()<=t)b0=new Date(b0.getTime()+864e5);
   for(var di=0;di<14;di++){var at2=b0.getTime()+di*864e5,mg=DAILY[Math.floor(at2/864e5)%DAILY.length];
    want[5000+di]={t:mg[0],b:mg[1],at:at2}}
   var add=[];
   Object.keys(want).forEach(function(id){
    if(have[id])return;var w=want[id];
    add.push({id:+id,title:w.t,body:w.b,schedule:{at:new Date(w.at),allowWhileIdle:true},channelId:CH})});
   if(add.length)await LN.schedule({notifications:add});
  }catch(e){}
  busy=false}

 perm(true).then(function(){sync();setInterval(sync,5000)});
 /* بنزامن لما التطبيق يرجع وكمان لما يتقفل/يتخبّى، عشان أي أوردر لسه متسجل يتجدول */
 document.addEventListener('visibilitychange',function(){sync()});
})();
