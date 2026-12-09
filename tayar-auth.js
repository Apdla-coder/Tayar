/* طيّار — جلسة واحدة لكل دور، منفصلة تماماً عن باقي الأدوار */
(function(){
 var S=document.currentScript;
 var ROLE=(S&&S.getAttribute('data-role'))||'cap';
 var URL_='https://kuzdbttvyoltjrwazfqh.supabase.co';
 var KEY_='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt1emRidHR2eW9sdGpyd2F6ZnFoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3MTM3NTUsImV4cCI6MjExMTI4OTc1NX0.aeVgGuzN9Wv9kA30mW8c_khEmVGWkS-6nBJtBWnYxlI';
 var SK='tayar_sess_'+ROLE;
 var TKEY='tayar_push_tok';
 var LBL={cap:'كابتن',rest:'مطعم',quick:'طلب سريع',admin:'مكتب',sa:'إدارة'};
 if(!window.supabase){return}
 var client=window.supabase.createClient(URL_,KEY_,{auth:{
   storageKey:SK,
   persistSession:true,
   autoRefreshToken:true,
   detectSessionInUrl:(ROLE==='admin'||ROLE==='sa')
 }});
 window.TAYAR_SB=client;
 window.TAYAR_ROLE=ROLE;
 window.TAYAR_BUILD='TYBU-2026-12-09-12';

 var refreshing=null,kicked=false,checking=false,lastCheck=0;

 function tok(){try{return localStorage.getItem(TKEY)||''}catch(e){return ''}}
 function wipe(){
  try{localStorage.removeItem(SK)}catch(e){}
  try{localStorage.removeItem(TKEY)}catch(e){}
 }
 function say(msg){
  try{
   var d=document.getElementById('tayar_msg');
   if(!d){d=document.createElement('div');d.id='tayar_msg';
    d.style.cssText='position:fixed;left:12px;right:12px;bottom:18px;z-index:99999;background:#1b1f27;color:#fff;padding:14px 16px;border-radius:14px;font-size:14px;line-height:1.8;box-shadow:0 10px 30px rgba(0,0,0,.35);direction:rtl;text-align:right';
    document.body.appendChild(d)}
   d.textContent=msg;
  }catch(e){}
 }
 function refreshOnce(){
  if(!refreshing){
   refreshing=client.auth.refreshSession().then(function(r){refreshing=null;return (r&&r.data&&r.data.session)||null},
    function(){refreshing=null;return null});
  }
  return refreshing;
 }
 function kick(msg){
  if(kicked)return;
  kicked=true;
  say(msg);
  try{client.auth.signOut({scope:'local'}).then(function(){},function(){})}catch(e){}
  wipe();
  setTimeout(function(){try{location.reload()}catch(e){}},2400);
 }
 var HOME={sa:'superadmin.html',admin:'admin.html',rest:'restaurant.html',cap:'index.html'};
 function goHome(got,sess){
  try{
   var h=HOME[got];if(!h)return false;
   var now=Date.now(),last=+(sessionStorage.getItem('tayar_rd')||0);
   if(now-last<6000)return false;
   sessionStorage.setItem('tayar_rd',String(now));
   var raw=localStorage.getItem(SK);
   if(raw)localStorage.setItem('tayar_sess_'+got,raw);
   kicked=true;
   location.replace(h);
   return true;
  }catch(e){return false}
 }
 function checkRole(sess){
  if(!sess||kicked||checking)return;
  if(Date.now()-lastCheck<4000)return;
  lastCheck=Date.now();checking=true;
  client.rpc('tayar_my_role').then(function(r){
   checking=false;
   if(!r||r.error)return;
   var got=String(r.data||'none');
   if(got===ROLE)return;
   if((ROLE==='rest'||ROLE==='quick')&&got==='rest')return;
   if(goHome(got,sess))return;
   kick('الحساب اللي فاتح دلوقتي حساب '+(LBL[got]||got)+'، ودي صفحة '+(LBL[ROLE]||ROLE)+'. اتعمل خروج من الصفحة دي عشان مايحصلش خلط — افتح الصفحة الصح أو سجّل دخول بحساب تاني.');
  },function(){checking=false});
 }

 var _f=window.fetch;
 window.fetch=function(input,init){
  var self=this,args=arguments;
  return _f.apply(self,args).then(function(r){
   if(!r||r.status!==401)return r;
   var a=null;
   try{
    var h=init&&init.headers;
    if(!h)return r;
    a=(typeof h.get==='function')?h.get('Authorization'):(h.Authorization||h.authorization);
   }catch(e){return r}
   if(!a)return r;
   return refreshOnce().then(function(s){
    if(!s||!s.access_token)return r;
    var init2={};for(var k in init)init2[k]=init[k];
    var hd=new Headers(init&&init.headers);
    hd.set('Authorization','Bearer '+s.access_token);
    init2.headers=hd;
    return _f.call(self,input,init2);
   });
  });
 };

 var _so=client.auth.signOut.bind(client.auth);
 client.auth.signOut=function(o){
  var t=tok();
  if(t){
   try{client.rpc('tayar_push_token_del',{p_token:t}).then(function(){},function(){})}catch(e){}
  }
  var p=_so(o);
  try{p.then(function(){wipe()},function(){wipe()})}catch(e){wipe()}
  return p;
 };

 try{
  client.auth.onAuthStateChange(function(ev,sess){
   if(!sess)return;
   if(ev==='INITIAL_SESSION'||ev==='SIGNED_IN'||ev==='TOKEN_REFRESHED'||ev==='USER_UPDATED'){
    setTimeout(function(){checkRole(sess)},0);
   }
  });
 }catch(e){}

 client.auth.getSession().then(function(r){
  var s=r&&r.data&&r.data.session;
  if(s)setTimeout(function(){checkRole(s)},0);
 },function(){});

 var App=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App;
 if(App&&App.addListener){
  try{
   App.addListener('backButton',function(){
    try{
     var ovs=[].slice.call(document.querySelectorAll('.sh.on,.ov.on,.rOv.on'));
     if(ovs.length){
      var top=ovs[ovs.length-1];
      var x=top.querySelector('.x,.cl,.close,[data-close]');
      if(x&&x.click){x.click();return}
      top.classList.remove('on');
      return;
     }
     if(location.hash){try{location.hash=''}catch(e){};return}
     if(typeof window.tayarBack==='function'&&window.tayarBack()===true)return;
     if(App.minimizeApp){App.minimizeApp();return}
    }catch(e){}
   });
  }catch(e){}
 }

 window.TAYAR_AUTH={
  role:ROLE,
  label:LBL[ROLE]||ROLE,
  client:client,
  session:function(){return client.auth.getSession()},
  guard:checkRole,
  refresh:refreshOnce,
  logout:function(o){return client.auth.signOut(o||{scope:'local'})},
  clear:wipe,
  say:say
 };
})();
