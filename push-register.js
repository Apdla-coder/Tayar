(function(){
 var C=window.Capacitor;
 if(!C||!C.isNativePlatform||!C.isNativePlatform())return;
 var PN=C.Plugins&&C.Plugins.PushNotifications;
 if(!PN)return;
 var sent=false;
 async function go(){
  if(sent)return;
  try{
   var p=await PN.requestPermissions();
   if(!p||p.receive!=='granted')return;
   await PN.addListener('registration',async function(t){
    try{
     var uid=(typeof S!=='undefined'&&S&&S.uid)?S.uid:null;
     if(!uid||!t||!t.value)return;
     await sb.from('push_tokens').upsert({token:t.value,user_id:uid,platform:'android',updated_at:new Date().toISOString()});
    }catch(e){}
   });
   await PN.register();
   sent=true;
  }catch(e){}
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);
 else go();
 setInterval(function(){try{if(typeof S!=='undefined'&&S&&S.uid)go()}catch(e){}},20000);
})();
