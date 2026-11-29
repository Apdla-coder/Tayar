/* إشعارات أندرويد الأصلية (بتشتغل جوه الـ APK بس، والمتصفح مش بيتأثر) */
(function(){
 var C=window.Capacitor;
 if(!C||!C.isNativePlatform||!C.isNativePlatform())return;
 var LN=C.Plugins&&C.Plugins.LocalNotifications;
 if(!LN)return;
 var ok=false,busy=false,CH='tayar',cnt=0;
 function oid(id){return 1000+(id%2000000000)}
 async function init(){
  try{
   var p=await LN.checkPermissions();
   if(p.display!=='granted')p=await LN.requestPermissions();
   ok=p.display==='granted';
   if(ok)await LN.createChannel({id:CH,name:'تنبيهات الشفت والأوردرات',importance:4,vibration:true,visibility:1});
  }catch(e){}}
 function now(t,b,id){try{LN.schedule({notifications:[{id:id,title:t,body:b,schedule:{at:new Date(Date.now()+800)},channelId:CH}]})}catch(e){}}
 window.ntf=function(t,b,tag){if(tag==='end'&&ok)now(t,b,20)};
 async function sync(){
  if(!ok||busy)return;busy=true;
  try{
   var t=Date.now(),want={},s=null;
   if(typeof uid!=='undefined'&&uid&&typeof act==='function')s=act();
   if(s){
    for(var k=1;k<=3;k++){var at=s.start_ts+k*144e5;if(at>t)want[10+k]={t:'🛵 الشفت لسه شغال',b:'بقاله '+(k*4)+' ساعات، لو خلصت إنهيه',at:at}}
    var seen={};try{seen=JSON.parse(localStorage.getItem('nn2')||'{}')}catch(e){}
    orders.forEach(function(o){
     if(o.shift_id!==s.id||o.done)return;
     var at=o.ts+27e5,id=oid(o.id);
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
 init().then(function(){sync();setInterval(sync,15000)});
 document.addEventListener('visibilitychange',function(){if(!document.hidden)sync()});
})();
