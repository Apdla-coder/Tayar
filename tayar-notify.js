/* محرّك إشعارات طيّار الموحّد: حدث ثم رسالة ثم قنوات التوصيل (صوت، توست، إشعار نظام).
   الصفحة تقدر تحدد نوع الصوت بتاعها قبل التحميل: window.TAYAR_TN_KIND و window.TAYAR_TN_TONE. */
var TN=(function(){
 var KEY='tayar_ntf',SKEY='tayar_nseen',AC=null,touched=false,CH=[],LOC=0,MUTE={},BUF=null,BREQ=0,BRAND='assets/tayar-chime.mp3?v=1',OA=null,OAPRIMED=false;
 var PAT={
  order_new:[[660,0],[880,.12],[660,.24],[880,.36]],
  cap_accepted:[[523,0],[659,.1],[784,.2]],
  delivered:[[523,0],[659,.1],[784,.2],[1047,.3]],
  cancelled:[[330,0],[220,.12],[330,.24],[220,.36]],
  released:[[392,0],[294,.12],[392,.24]],
  attention:[[880,0],[1175,.15],[880,.3]],
  error:[[220,0],[196,.16]],
  test:[[660,0],[880,.1]]
 };
 var KIND=(window.TAYAR_TN_KIND)||{cancelled:'err',cap_cancel:'err',rejected:'err',expired:'err',released:'err',order_cancelled:'err',order_reassigned:'err',order_taken_back:'err',order_changed:'err',error:'err'};
 var TONE=(window.TAYAR_TN_TONE)||{order_cancelled:'cancelled',order_reassigned:'released',order_taken_back:'released',order_changed:'released',order_new:'order_new',offer_new:'order_new',office_new:'attention',captain_new:'attention',rejected:'released',released:'released',reassigned:'released',reopened:'order_new',cap_cancel:'cancelled',expired:'cancelled',delivered:'order_new',cap_accepted:'order_new'};
 function S(){var d={on:true,snd:true};try{var s=JSON.parse(localStorage.getItem(KEY)||'{}');for(var k in s)d[k]=s[k]}catch(e){}return d}
 function put(k,v){var s={};try{s=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){}s[k]=v;try{localStorage.setItem(KEY,JSON.stringify(s))}catch(e){}}
 function unlock(){touched=true;try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume()}catch(e){};loadBrand();oaPrime()}
 ['touchstart','click','keydown'].forEach(function(e){document.addEventListener(e,unlock,{passive:true})});
 function canPlay(){return touched&&!!AC&&AC.state==='running'}
 /* رنة الأوردر: ملف mp3 (نفس مسار الصفحة) — أضمن من الـoscillators لو الـAudioContext واقف */
 function oa(){
  if(OA)return OA;
  try{OA=new Audio('assets/tayar-ring.mp3?v=1');OA.preload='auto';OA.loop=false;OA.volume=0.95;try{OA.setAttribute('playsinline','')}catch(e){}}catch(e){OA=null}
  return OA;
 }
 function oaPrime(){
  var a=oa();if(!a||OAPRIMED)return;
  try{
   a.muted=true;var p=a.play();
   var done=function(){try{if(!a.paused&&!a.muted)return;a.pause();a.currentTime=0;a.muted=false;OAPRIMED=true}catch(e){}};
   if(p&&p.then)p.then(done,function(){try{a.muted=false}catch(x){}});else done();
  }catch(e){try{a.muted=false}catch(x){}}
 }
 /* نغمة طيّار: ملف واحد (assets/tayar-chime.mp3) لكل تنبيه مش أوردر جديد */
 function loadBrand(){
  if(BUF||BREQ||!AC)return;BREQ=1;
  try{fetch(BRAND).then(function(r){if(!r.ok)throw 0;return r.arrayBuffer()}).then(function(b){
   if(!AC){BREQ=0;return}
   var done=function(buf){BUF=buf};
   var pr=AC.decodeAudioData(b,done,function(){BREQ=0});
   if(pr&&pr.then)pr.then(done,function(){BREQ=0});
  }).catch(function(){BREQ=0})}catch(e){BREQ=0}
 }
 function brand(vol){
  if(!canPlay())return false;
  if(!BUF){loadBrand();return false}
  try{var s=AC.createBufferSource(),g=AC.createGain();s.buffer=BUF;g.gain.value=(vol==null?0.5:+vol);s.connect(g);g.connect(AC.destination);s.start(0);return true}catch(e){return false}
 }
 /* رنة الأوردر الجديد: توقيع طيّار — زووم سكوتر (نويز مفلتر + سفارة 680→1520Hz) وبعده E6 ثم G5 */
 var NBUF=null,CURVE=null;
 function noiseBuf(){
  if(NBUF)return NBUF;
  var n=Math.floor(AC.sampleRate*0.5);NBUF=AC.createBuffer(1,n,AC.sampleRate);
  var d=NBUF.getChannelData(0);for(var i=0;i<n;i++)d[i]=Math.random()*2-1;
  return NBUF;
 }
 function softCurve(){
  if(CURVE)return CURVE;
  var n=1024,c=new Float32Array(n);
  for(var i=0;i<n;i++){var x=i*2/(n-1)-1;c[i]=Math.tanh(x*1.25)/Math.tanh(1.25)}
  CURVE=c;return c;
 }
 function bellAt(dest,t0,f,parts,amp,dur){
  for(var k=0;k<parts.length;k++){
   var p=parts[k],o=AC.createOscillator(),g=AC.createGain(),end=t0+Math.min(dur,4.2/p[2]);
   o.type='sine';o.frequency.value=f*p[0];
   g.gain.setValueAtTime(0.0001,t0);
   g.gain.linearRampToValueAtTime(amp*p[1],t0+0.004);
   g.gain.exponentialRampToValueAtTime(0.0001,end);
   o.connect(g);g.connect(dest);o.start(t0);o.stop(end+0.02);
  }}
 function orderSound(vol){
  if(!AC||AC.state!=='running')return false;
  try{
   var t0=AC.currentTime+0.03,V=(vol==null?0.95:+vol);
   var master=AC.createGain(),sh=AC.createWaveShaper();
   sh.curve=softCurve();master.gain.value=V;master.connect(sh);sh.connect(AC.destination);
   var ns=AC.createBufferSource(),bp=AC.createBiquadFilter(),ng=AC.createGain();
   ns.buffer=noiseBuf();bp.type='bandpass';bp.frequency.value=2000;bp.Q.value=0.8;
   ng.gain.setValueAtTime(0.0001,t0);ng.gain.linearRampToValueAtTime(0.22,t0+0.05);
   ng.gain.exponentialRampToValueAtTime(0.0001,t0+0.34);
   ns.connect(bp);bp.connect(ng);ng.connect(master);ns.start(t0);ns.stop(t0+0.36);
   var so=AC.createOscillator(),sg=AC.createGain(),am=AC.createOscillator(),amg=AC.createGain();
   so.type='sine';so.frequency.setValueAtTime(680,t0);so.frequency.exponentialRampToValueAtTime(1520,t0+0.26);
   sg.gain.setValueAtTime(0.0001,t0);sg.gain.linearRampToValueAtTime(0.42,t0+0.03);
   sg.gain.exponentialRampToValueAtTime(0.0001,t0+0.30);
   am.frequency.value=7;amg.gain.value=0.12;am.connect(amg);amg.connect(sg.gain);
   so.connect(sg);sg.connect(master);so.start(t0);so.stop(t0+0.31);am.start(t0);am.stop(t0+0.32);
   bellAt(master,t0+0.30,1318.51,[[1,1.0,5.5],[2,0.35,8],[3,0.15,12]],0.60,0.45);
   bellAt(master,t0+0.42,783.99,[[1,1.0,2.6],[4,0.28,7],[9.2,0.05,15]],0.68,1.35);
   return true;
  }catch(e){return false}
 }
 function ringSound(vol){
  var a=oa();
  if(a){
   try{
    a.volume=(vol==null?0.95:+vol);a.muted=false;try{a.currentTime=0}catch(e){}
    var p=a.play();
    if(p&&p.catch)p.catch(function(){try{orderSound(vol)}catch(e){}});
    return true;
   }catch(e){}
  }
  if(!canPlay())return false;
  return orderSound(vol==null?0.95:+vol);
 }
 var RINGED={order_new:1,offer_new:1,reopened:1};
 var BRANDED={cap_accepted:1,delivered:1,reassigned:1,attention:1,office_new:1,captain_new:1};
 function play(t){
  var k=TONE[t]||t;
  if(RINGED[k]&&ringSound(0.95)){
   return;
  }
  if(BRANDED[k]&&brand(0.5)){
   return;
  }
  var P=PAT[k]||PAT.attention;
  P.forEach(function(p){
   var o=AC.createOscillator(),g=AC.createGain(),s=AC.currentTime+p[1];
   o.type='triangle';o.frequency.value=p[0];
   g.gain.setValueAtTime(.0001,s);g.gain.exponentialRampToValueAtTime(.45,s+.015);g.gain.exponentialRampToValueAtTime(.0001,s+.18);
   o.connect(g);g.connect(AC.destination);o.start(s);o.stop(s+.19)});
 }
 function seenMap(){try{return JSON.parse(localStorage.getItem(SKEY)||'{}')}catch(e){return{}}}
 function claim(k){
  var m=seenMap(),now=Date.now();
  for(var x in m)if(now-m[x]>216e5)delete m[x];
  if(m[k])return false;
  m[k]=now;try{localStorage.setItem(SKEY,JSON.stringify(m))}catch(e){}
  return true;
 }
 function hears(a){
  var me=api.me?api.me():{};
  if(!a)return true;
  for(var k in a){if(a[k]!=null&&me[k]!==a[k])return false}
  return true;
 }
 function line(p){return p.title+(p.body?' · '+p.body:'')}
 function addChannel(name,fn){CH=CH.filter(function(c){return c.name!==name});CH.push({name:name,fn:fn})}
 addChannel('sound',function(p){
  var s=S();if(!s.snd||!canPlay())return;
  play(p.type)});
 addChannel('toast',function(p){
  var k=KIND[p.type]||'ok',m=line(p);
  if(window.TY&&TY.toast)TY.toast(m,k,5000);else if(typeof toast==='function')toast(m,k)});
 addChannel('system',function(p){
  if(!document.hidden||!S().on)return;
  if(!('Notification' in window)||Notification.permission!=='granted')return;
  try{new Notification(p.title,{body:p.body||'',tag:p.tag||p.key,lang:'ar',dir:'rtl'})}catch(e){}});
 function notify(p,opt){
  try{
   opt=opt||{};
   if(!p||!p.key)return false;
   if(opt.live&&!opt.live())return false;
   if(!hears(p.audience))return false;
   if(!claim(p.key))return false;
   var skip=opt.skip||[];
   CH.forEach(function(c){if(skip.indexOf(c.name)>=0)return;try{c.fn(p)}catch(e){}});
   return true;
  }catch(e){return false}
 }
 function mute(k){MUTE[k]=Date.now()}
 function muted(k){var t=MUTE[k];return !!t&&Date.now()-t<120000}
 function local(){LOC=Date.now()}
 function recentLocal(){return Date.now()-LOC<20000}
 function bell(id){
  var b=document.getElementById(id);if(!b)return;
  function paint(){var on=S().snd;b.textContent=on?'🔔':'🔕';b.title=on?'الصوت شغال':'الصوت موقوف';b.setAttribute('aria-label',b.title)}
  b.onclick=function(){var on=!S().snd;put('snd',on);unlock();paint();if(on&&canPlay())play('test')};
  paint();
 }
 var api={notify:notify,brand:brand,ringSound:ringSound,addChannel:addChannel,mute:mute,muted:muted,local:local,recentLocal:recentLocal,bell:bell,settings:S,me:null,audience:null};
 return api;
})();

/* أحداث الطلبات ورسائلها (نفس النسخة في المطعم والسوبر أدمن والطلب السريع) */
TN.EVENTS={
 order_new:['platform_admin','restaurant'],
 cap_accepted:['platform_admin','restaurant'],
 rejected:['platform_admin','restaurant'],
 released:['platform_admin','restaurant'],
 reassigned:['platform_admin','restaurant'],
 reopened:['platform_admin','restaurant'],
 cancelled:['platform_admin','restaurant'],
 cap_cancel:['platform_admin','restaurant'],
 delivered:['platform_admin','restaurant'],
 expired:['platform_admin','restaurant'],
 problem:['platform_admin','restaurant']
};
TN.say=function(t,r,who){
 var R=r.last_reject_reason?' · السبب: '+r.last_reject_reason:'';
 var C=r.cancel_reason?' · السبب: '+r.cancel_reason:'';
 var A=(r.office_name||'مطعم')+(r.addr?' · '+r.addr:'');
 switch(t){
  case 'order_new':return ['طلب جديد · '+(r.office_name||'مطعم'),(r.addr||'')+((r.price+r.fee)?' · '+n(r.price+r.fee)+' ج':'')];
  case 'cap_accepted':return [who+' استلم طلب',A];
  case 'rejected':return [who+' رفض الطلب',A+' · رجع للتوزيع'+R];
  case 'released':return ['طلب رجع للتوزيع',A+R];
  case 'reassigned':return ['اتغيّر الكابتن',A+' · الكابتن: '+who];
  case 'reopened':return ['طلب اتفتح تاني',A];
  case 'cancelled':return ['طلب اتلغى',A+C];
  case 'cap_cancel':return [who+' ألغى الطلب',A+C];
  case 'delivered':return [who+' سلّم الطلب',A];
  case 'expired':return ['محدش استلم الطلب',A];
  case 'problem':return [who+' بلّغ عن مشكلة',A+' · السبب: '+(r.problem_reason||'')+(r.problem_note?' · '+r.problem_note:'')];
 }
 return ['تحديث طلب',A];
};
TN.watchOrders=function(getRows,say,opt){
 var prev=null;
 return function(){
  var rows=getRows()||[],cur={};
  rows.forEach(function(r){cur[r.id]=r});
  if(prev===null){prev=cur;return}
  rows.forEach(function(r){
   var p=prev[r.id],t=null,who=r.cap_name||'كابتن';
   if(p===undefined){
    if(r.status==='new'&&!TN.recentLocal())t='order_new';
    else if(r.status==='assigned'||r.status==='picked')t='cap_accepted';
   }else{
    if(r.problem_ts&&r.problem_ts!==p.problem_ts)t='problem';
    else if(r.last_reject_ts&&r.last_reject_ts!==p.last_reject_ts)t=r.last_reject_by?'rejected':'released';
    else if(r.cancel_reason&&r.cancel_reason!==p.cancel_reason)t=(/كابتن/.test(r.cancelled_by||''))?'cap_cancel':'cancelled';
    else if(r.status!==p.status){
     if(r.status==='assigned'||r.status==='picked')t='cap_accepted';
     else if(r.status==='done')t='delivered';
     else if(r.status==='cancelled')t=(/مفيش كابتن/.test(r.cancelled_by||''))?'expired':'cancelled';
     else if(r.status==='new'&&p.status==='cancelled')t='reopened';
     else if(r.status==='new'&&(p.status==='assigned'||p.status==='picked'))t='released';
    }else if(r.status==='assigned'&&r.cap_id&&p.cap_id&&r.cap_id!==p.cap_id)t='reassigned';
   }
   if(!t)return;
   if(TN.EVENTS[t]&&TN.audience){}
   var m=(say&&say(t,r,who))||TN.say(t,r,who);
   TN.notify({key:t+':'+r.id+':'+r.status+':'+(r.last_reject_ts||'')+':'+(r.cancelled_ts||'')+':'+(r.problem_ts||''),type:t,title:m[0],body:m[1],audience:TN.audience(t,r),route:opt.route+'#order-'+r.id,tag:'o'+r.id},
    {live:function(){return getRows().some(function(x){return x.id===r.id&&x.status===r.status})}});
  });
  prev=cur;
 };
};
TN.watchRows=function(a,b,c){return TN.watchOrders(a,b,c)};
