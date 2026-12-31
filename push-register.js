(function(){
 var SENT={tok:null,uid:null};
 var HOOKED=false;
 function uidOf(){
  try{if(typeof S!=='undefined'&&S&&S.uid)return S.uid}catch(e){}
  try{if(typeof uid!=='undefined'&&uid)return uid}catch(e){}
  try{if(window.ME&&(ME.user_id||ME.id))return ME.user_id||ME.id}catch(e){}
  return null;
 }
 var QUIET={plugin_ok:1,perm:1,register_called:1,token_got:1,token_saved:1,token_saved_table:1,not_native:1};
 function log(kind,detail){
  try{
   if(QUIET[kind])return;
   if(typeof sb==='undefined'||!sb)return;
   var uid=uidOf();
   sb.from('app_debug').insert({user_id:uid,kind:kind,detail:String(detail||'').slice(0,500),ua:String(navigator.userAgent||'').slice(0,200)}).then(function(){},function(){});
  }catch(e){}
 }
 function native(){
  try{return !!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())}catch(e){return false}
 }
 function plugin(){
  try{var C=window.Capacitor;return (C&&C.Plugins&&C.Plugins.PushNotifications)||null}catch(e){return null}
 }
 var TOK=null;
 try{TOK=localStorage.getItem('tayar_ptok')||null}catch(e){}

 function save(){
  if(window.TAYAR_OFF)return;
  if(!TOK){try{if(window.TayarNative&&TayarNative.pushToken){var pt=String(TayarNative.pushToken()||'');if(pt){TOK=pt;try{localStorage.setItem('tayar_ptok',pt)}catch(e){}}}}catch(e){}}
  if(!TOK||typeof sb==='undefined'||!sb)return;
  var uid=uidOf();
  if(!uid)return;
  if(SENT.tok===TOK&&SENT.uid===uid)return;
  SENT.tok=TOK;SENT.uid=uid;
  try{
   sb.rpc('tayar_push_token_save',{p_token:TOK}).then(function(r){
    if(r&&r.error){
     log('rpc_error',r.error.message||String(r.error));
     sb.from('push_tokens').upsert({token:TOK,user_id:uid,platform:'android',updated_at:new Date().toISOString()}).then(function(x){
      if(x&&x.error){SENT.tok=null;log('token_save_error',x.error.message||String(x.error))}
      else log('token_saved_table',String(TOK).slice(-8));
     },function(e){SENT.tok=null;log('token_save_throw',String((e&&e.message)||e))});
     return;
    }
    log('token_saved',String(TOK).slice(-8));
   },function(e){
    SENT.tok=null;log('rpc_throw',String((e&&e.message)||e));
   });
  }catch(e){SENT.tok=null;log('save_catch',String((e&&e.message)||e))}
 }

 /* الخروج: امسح توكن الجهاز من push_tokens وهو لسه معاه جلسة */
 function tableDel(t){
  try{
   return sb.from('push_tokens').delete().eq('token',t).then(function(r){return !(r&&r.error)},function(){return false});
  }catch(e){return Promise.resolve(false)}
 }
 function del(){
  var t=TOK||'';
  if(!t||typeof sb==='undefined'||!sb)return Promise.resolve(false);
  try{
   return sb.rpc('tayar_push_token_del',{p_token:t}).then(function(r){
    if(r&&r.error){log('del_rpc_error',r.error.message||String(r.error));return tableDel(t)}
    log('token_deleted',String(t).slice(-8));
    return true;
   },function(e){log('del_rpc_throw',String((e&&e.message)||e));return tableDel(t)});
  }catch(e){return tableDel(t)}
 }
 function delFast(){
  return Promise.race([del(),new Promise(function(r){setTimeout(function(){r(false)},4000)})]);
 }
 function reset(){SENT.tok=null;SENT.uid=null}
function hookAuth(){}
 function clearTray(){
  var PN=plugin();
  if(!PN||!PN.removeAllDeliveredNotifications)return;
  try{PN.removeAllDeliveredNotifications().then(function(){},function(){})}catch(e){}
 }
function init(){
  clearTray();setTimeout(clearTray,1200);setTimeout(clearTray,3500);
  var PN=plugin();
  if(!PN){log('no_plugin','');return}
  log('plugin_ok','');
  try{
   PN.addListener('registration',function(t){
    TOK=(t&&t.value)||null;
    try{if(TOK)localStorage.setItem('tayar_ptok',TOK)}catch(e){}
    log('token_got',String(TOK||'').slice(-8));
    save();
   });
   PN.addListener('registrationError',function(e){
    log('reg_error',JSON.stringify(e||{}).slice(0,300));
   });
   PN.requestPermissions().then(function(p){
    log('perm',JSON.stringify(p||{}));
    if(p&&p.receive==='granted'){
     PN.register().then(function(){log('register_called','')},function(e){log('register_fail',String((e&&e.message)||e))});
    }
   },function(e){log('perm_fail',String((e&&e.message)||e))});
  }catch(e){log('init_throw',String((e&&e.message)||e))}
 }

 hookAuth();
 try{window.TayarPush={del:function(){return delFast()},reset:function(){reset()},clearTray:function(){clearTray()}}}catch(e){}
 try{document.addEventListener('visibilitychange',function(){if(!document.hidden)clearTray()})}catch(e){}
 setInterval(save,8000);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',save);else save();

 var tries=0;
 (function wait(){
  hookAuth();
  if(!native()){ if(++tries>12){log('not_native','');return} setTimeout(wait,1500); return }
  if(plugin()){init();return}
  if(++tries>20){log('no_capacitor','tries='+tries);return}
  setTimeout(wait,1500);
 })();
})();
