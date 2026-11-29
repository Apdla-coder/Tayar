/* إشعارات أندرويد الأصلية (بتشتغل جوه الـ APK بس، والمتصفح مش بيتأثر) */
(function(){
 var C=window.Capacitor;
 if(!C||!C.isNativePlatform||!C.isNativePlatform())return;
 var LN=C.Plugins&&C.Plugins.LocalNotifications;
 if(!LN)return;
 var LATE_MS=10*60*1000;            /* تنبيه الأوردر المتأخر بعد ١٠ دقايق */
 var TEST_ID=50;                    /* لازم بين 14 و 999 عشان المزامنة متلغيهوش */
 var ok=false,busy=false,CH='tayar',cnt=0;
 function oid(id){return 1000+(id%2000000000)}
 async function perm(ask){
  try{
   var p=await LN.checkPermissions();
   if(p.display!=='granted'&&ask)p=await LN.requestPermissions();
   var g=p.display==='granted';
   if(g&&!ok)await LN.createChannel({id:CH,name:'تنبيهات الشفت والأوردرات',importance:4,vibration:true,visibility:1});
   ok=g;
  }catch(e){}
  return ok}
 function now(t,b,id){try{LN.schedule({notifications:[{id:id,title:t,body:b,schedule:{at:new Date(Date.now()+800)},channelId:CH}]})}catch(e){}}
 window.ntf=function(t,b,tag){if(tag==='end'&&ok)now(t,b,20)};
 async function sync(){
  if(busy)return;
  if(!ok&&!(await perm(false)))return;
  busy=true;
  try{
   var t=Date.now(),want={},s=null;
   if(typeof uid!=='undefined'&&uid&&typeof act==='function')s=act();
   if(s){
    for(var k=1;k<=3;k++){var at=s.start_ts+k*144e5;if(at>t)want[10+k]={t:'🛵 الشفت لسه شغال',b:'بقاله '+(k*4)+' ساعات، لو خلصت إنهيه',at:at}}
    var seen={};try{seen=JSON.parse(localStorage.getItem('nn2')||'{}')}catch(e){}
    orders.forEach(function(o){
     if(o.shift_id!==s.id||o.done)return;
     var at=o.ts+LATE_MS,id=oid(o.id);
     if(at>t){want[id]={t:'📦 أوردر لسه ماتسلمش',b:o.addr||o.phone,at:at};seen[o.id]=1}
     else if(!seen[o.id]){seen[o.id]=1;now('📦 أوردر لسه ماتسلمش',o.addr||o.phone,100+(cnt++%800))}
    });
    try{localStorage.setItem('nn2',JSON.stringify(seen))}catch(e){}
   }
   var pend=(await LN.getPending()).notifications||[],have={},drop=[];
   pend.forEach(function(n){if(n.id>13&&n.id<1000)return;have[n.id]=1;if(!want[n.id])drop.push({id:n.id})});
   if(drop.length)await LN.cancel({notifications:drop});
   var add=[];
   Object.keys(want).forEach(function(id){
    if(have[id])return;var w=want[id];
    add.push({id:+id,title:w.t,body:w.b,schedule:{at:new Date(w.at),allowWhileIdle:true},channelId:CH})});
   if(add.length)await LN.schedule({notifications:add});
  }catch(e){}
  busy=false}

 /* ===== زرار اختبار الإشعار ===== */
 function toast(msg){
  var t=document.getElementById('tn-toast');
  if(!t){
   t=document.createElement('div');t.id='tn-toast';
   t.style.cssText='position:fixed;left:12px;right:12px;bottom:calc(76px + env(safe-area-inset-bottom,0px));z-index:2147483647;background:#1f2937;color:#fff;padding:12px 14px;border-radius:12px;font:14px/1.5 system-ui,sans-serif;text-align:center;direction:rtl;box-shadow:0 4px 16px rgba(0,0,0,.35);display:none';
   document.body.appendChild(t)}
  t.textContent=msg;t.style.display='block';
  clearTimeout(t._h);t._h=setTimeout(function(){t.style.display='none'},8000)}
 async function runTest(){
  try{
   if(!(await perm(true))){toast('الإذن مرفوض. فعّله من إعدادات الموبايل ← التطبيقات ← Tayar ← الإشعارات.');return}
   var exact='';
   try{if(LN.checkExactNotificationSetting){var e=await LN.checkExactNotificationSetting();exact=e&&e.exact_alarm}}catch(x){}
   await LN.schedule({notifications:[{id:TEST_ID,title:'🔔 اختبار إشعار Tayar',body:'الإشعارات شغالة حتى والموبايل مقفول ✅',schedule:{at:new Date(Date.now()+30000),allowWhileIdle:true},channelId:CH}]});
   toast('تمام ✅ هيجيلك إشعار بعد ٣٠ ثانية. اقفل الشاشة وسيب الموبايل.'+(exact==='denied'?' (المنبهات الدقيقة مقفولة، فممكن يتأخر شوية)':''))
  }catch(e){toast('حصل خطأ: '+(e&&e.message?e.message:e))}}
 function addBtn(){
  if(document.getElementById('tn-btn'))return;
  var b=document.createElement('button');
  b.id='tn-btn';b.type='button';b.textContent='🔔';b.setAttribute('aria-label','اختبار الإشعار');
  b.style.cssText='position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:2147483646;width:48px;height:48px;border-radius:50%;border:0;background:#f59e0b;color:#fff;font-size:22px;box-shadow:0 3px 12px rgba(0,0,0,.35);cursor:pointer';
  b.addEventListener('click',runTest);
  document.body.appendChild(b)}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addBtn);else addBtn();

 perm(true).then(function(){sync();setInterval(sync,5000)});
 /* بنزامن لما التطبيق يرجع وكمان لما يتقفل/يتخبّى، عشان أي أوردر لسه متسجل يتجدول */
 document.addEventListener('visibilitychange',function(){sync()});
})();
