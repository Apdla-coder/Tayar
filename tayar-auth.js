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
 window.TAYAR_BUILD='TYBU-2026-12-09-23';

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
  setTimeout(function(){kicked=false},12000);
 }
 var HOME={sa:'superadmin.html',admin:'admin.html',rest:'restaurant.html',cap:'index.html'};
 function goHome(got,sess){
  if(homeMode())return false;
  try{
   var h=HOME[got];if(!h)return false;
   var now=Date.now(),last=+(sessionStorage.getItem('tayar_rd')||0);
   if(now-last<6000)return false;
   sessionStorage.setItem('tayar_rd',String(now));
   var raw=localStorage.getItem(SK);
   if(raw)localStorage.setItem('tayar_sess_'+got,raw);
   kicked=true;
   if(homeMode())return;
   location.replace(h);
   return true;
  }catch(e){return false}
 }
 var refused='';
 function checkRole(sess){
  if(homeMode())return;
  if(!sess||kicked||checking)return;
  if(Date.now()-lastCheck<4000)return;
  lastCheck=Date.now();checking=true;
  client.rpc('tayar_my_role').then(function(r){
   checking=false;
   if(!r||r.error)return;
   var got=String(r.data||'none');
   if(got===ROLE)return;
   if((ROLE==='rest'||ROLE==='quick')&&got==='rest')return;
   if(got==='none'||!HOME[got])return;
   if(window.__tyGlobalLogin){goHome(got,sess);return}
   if(refused===got)return;
   refused=got;
   kick('الحساب ده مش حساب '+(LBL[ROLE]||ROLE)+' — ده حساب '+(LBL[got]||got)+'. سجّل دخول بحساب '+(LBL[ROLE]||ROLE)+'.');
   try{_so({scope:'local'})}catch(e){}
   try{wipe()}catch(e){}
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

 /* ==== رجوع: زرار في الهيدر + زر الموبايل عبر History ==== */
 function roleHome(){
  return client.auth.getSession().then(function(r){
   var s=r&&r.data&&r.data.session;if(!s)return null;
   return client.rpc('tayar_my_role').then(function(q){
    var got=q&&!q.error?String(q.data||'none'):'';
    return HOME[got]||null;
   },function(){return null});
  },function(){return null});
 }
 function here(p){return location.pathname.replace(/\/+$/,'').split('/').pop()===p}
 function homeMode(){try{return /(^|[?&#])home(=1)?(&|$)/.test((location.search||'')+'&'+(location.hash||''))}catch(e){return false}}
 function openPicker(){try{if(!document.getElementById('lg'))return;document.getElementById('lg').classList.add('on')}catch(e){}}
 function addHomeLogout(){
  try{
   var lg=document.getElementById('lg');if(!lg||lg.querySelector('#tyHomeOut'))return;
   client.auth.getSession().then(function(r){
    var on=!!(r&&r.data&&r.data.session);if(!on)return;
    var pn=lg.querySelector('.pn')||lg;
    var b=document.createElement('button');
    b.id='tyHomeOut';b.type='button';
    b.textContent='تسجيل الخروج من الحساب الحالي';
    b.style.cssText='display:block;width:100%;margin:0 0 10px;border:1px solid rgba(200,60,60,.5);background:transparent;color:#c62828;border-radius:14px;padding:11px 12px;font:800 13px/1 Tajawal,"Segoe UI",Tahoma,sans-serif;cursor:pointer';
    b.onclick=function(){try{wipeSession()}catch(e){};try{location.replace(homeURL())}catch(e){}};
    pn.insertBefore(b,pn.firstChild);
   },function(){});
  }catch(e){}
 }
 function showHome(){
  var fire=function(){try{if(window.Welcome&&Welcome.open)Welcome.open(0)}catch(e){}};
  fire();setTimeout(fire,400);setTimeout(fire,1200);setTimeout(fire,2600);
 }
 function showPicker(){
  var fire=function(){openPicker();addHomeLogout();try{if(window.Welcome&&Welcome.close)Welcome.close()}catch(e){}try{if(window.AppTour&&AppTour.close)AppTour.close()}catch(e){}};
  fire();setTimeout(fire,150);setTimeout(fire,500);setTimeout(fire,1200);setTimeout(fire,2400);setTimeout(fire,4000);
 }
 function goBackHome(){
  roleHome().then(function(h){
   if(h&&!here(h)){location.href=h;return}
   try{history.back()}catch(e){}
  });
 }
 function mountBack(){
  try{
   if(!document.body)return;
   if(!document.getElementById('tyBack')){
    var b=document.createElement('button');
    b.id='tyBack';b.type='button';b.setAttribute('aria-label','رجوع');
    b.innerHTML='<span style="font-size:22px;line-height:1;font-weight:800">›</span>';
    b.style.cssText='position:fixed;top:10px;left:10px;z-index:9997;width:40px;height:40px;border-radius:50%;border:1px solid rgba(140,140,140,.35);background:var(--card,#fff);color:var(--tx,#111);display:none;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,.18);font:inherit;direction:rtl;padding:0';
    b.onclick=function(){goBackHome()};
    document.body.appendChild(b);
   }
   roleHome().then(function(h){
    var b=document.getElementById('tyBack');if(!b)return;
    if(!homeMode()&&h&&!here(h))b.style.display='flex';
   });
  }catch(e){}
 }
 function topOverlay(){try{var o=[].slice.call(document.querySelectorAll('.sh.on,.ov.on,.rOv.on'));return o.length?o[o.length-1]:null}catch(e){return null}}
 function closeOverlay(t){
  try{
   var x=t.querySelector('.x,.cl,.close,[data-close]');
   if(x&&x.click){x.click();return true}
   t.classList.remove('on');return true;
  }catch(e){return false}
 }
 try{history.replaceState({t:1},'')}catch(e){}
 try{history.pushState({t:1},'')}catch(e){}
 window.addEventListener('popstate',function(){
  var t=topOverlay();
  if(t&&closeOverlay(t)){try{history.pushState({t:1},'')}catch(e){}return}
  if(typeof window.tayarBack==='function'){var r=false;try{r=window.tayarBack()===true}catch(e){}
   if(r){try{history.pushState({t:1},'')}catch(e){}return}}
  if(location.hash){try{history.replaceState({t:1},'',location.pathname+location.search)}catch(e){}return}
  roleHome().then(function(h){
   if(h&&!here(h)){location.href=h;return}
   if(!homeMode()){try{location.replace(homeURL());return}catch(e){}}
   var A2=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App;
   if(A2&&A2.minimizeApp){try{A2.minimizeApp();return}catch(e){}}
   try{history.pushState({t:1},'')}catch(e){}
  },function(){try{location.replace(homeURL())}catch(e){}});
 });
 function wipeSession(){
  try{client.auth.signOut({scope:'local'})}catch(e){}
  try{Object.keys(localStorage).forEach(function(k){if(/^sb-/.test(k)||k===SK||/^tayar_sess_/.test(k)||k==='tayar_active_uid'){try{localStorage.removeItem(k)}catch(e){}}})}catch(e){}
  try{sessionStorage.clear()}catch(e){}
  try{if(window.indexedDB&&indexedDB.databases){indexedDB.databases().then(function(dbs){(dbs||[]).forEach(function(d){try{if(d&&d.name&&/supabase/i.test(d.name))indexedDB.deleteDatabase(d.name)}catch(e){}})})}}catch(e){}
 }
 function homeURL(){try{return location.origin+location.pathname.replace(/[^\/]*$/,'')+'index.html?home=1'}catch(e){return 'index.html?home=1'}}
 function exitBar(){return document.getElementById('tyExit')}
 function buildExit(){
  var d=exitBar();if(d)return d;
  d=document.createElement('div');
  d.id='tyExit';d.setAttribute('dir','rtl');
  var ic='width:38px;height:38px;border-radius:12px;border:1px solid rgba(140,140,140,.35);background:var(--card,#fff);color:var(--tx,#111);display:flex;align-items:center;justify-content:center;font:800 18px/1 Tajawal,"Segoe UI",Tahoma,sans-serif;cursor:pointer;box-shadow:0 6px 16px rgba(0,0,0,.14);padding:0';
  d.innerHTML='<button type="button" id="tyMenuBtn" aria-label="القائمة" style="'+ic+'">☰</button>';
  var sheet=document.createElement('div');
  sheet.id='tyMenuSheet';
  sheet.className='sh';
  sheet.style.cssText='position:fixed;inset:0;z-index:9998;display:none;align-items:flex-end;justify-content:center;background:rgba(10,12,16,.45)';
  var bit='display:block;width:100%;border:1px solid rgba(140,140,140,.35);background:var(--card,#fff);color:var(--tx,#111);border-radius:14px;padding:15px 14px;font:800 14px/1 Tajawal,"Segoe UI",Tahoma,sans-serif;cursor:pointer;margin-bottom:10px;text-decoration:none;text-align:center;box-sizing:border-box';
  sheet.innerHTML='<div style="width:100%;max-width:460px;background:var(--bg,#fff);border-radius:20px 20px 0 0;padding:16px 14px calc(18px + env(safe-area-inset-bottom,0px));direction:rtl">'+
   '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px"><b style="font-size:14px;color:var(--tx,#111)">القائمة</b><button type="button" id="tyMenuX" aria-label="إغلاق" style="width:34px;height:34px;border-radius:50%;border:1px solid rgba(140,140,140,.35);background:transparent;color:var(--tx,#111);font:800 16px/1 Tajawal;cursor:pointer">✕</button></div>'+
   '<a data-x="home" href="'+homeURL()+'" style="'+bit+'">رجوع للرئيسية</a>'+
   '<button type="button" data-x="out" style="'+bit+';color:#c62828;border-color:rgba(198,40,40,.4)">تسجيل الخروج</button>'+
   '</div>';
  document.body.appendChild(sheet);
  document.body.appendChild(d);
  d.querySelector('#tyMenuBtn').addEventListener('click',function(ev){ev.stopPropagation();sheet.style.display='flex'});
  sheet.querySelector('#tyMenuX').addEventListener('click',function(){sheet.style.display='none'});
  sheet.addEventListener('click',function(ev){if(ev.target===sheet)sheet.style.display='none'});
  sheet.addEventListener('click',function(ev){
   var b=ev.target&&ev.target.closest?ev.target.closest('[data-x]'):null;if(!b)return;
   var a=b.getAttribute('data-x');
   if(a==='home'){
    if(!window.__tyHasSess){try{ev.preventDefault()}catch(e){}
     try{wipeSession()}catch(e){}
     var go=homeURL();
     try{location.replace(go)}catch(e){try{location.href=go}catch(e2){}}
    }
    return;
   }
   if(a==='out'){
    b.disabled=true;
    try{wipeSession()}catch(e){}
    setTimeout(function(){try{location.replace(homeURL())}catch(e){}},300);
   }
  });
  return d;
 }
 function paintExit(){
  try{
   var sheet=document.getElementById('tyMenuSheet');if(!sheet)return;
   var o=sheet.querySelector('[data-x="out"]'),h=sheet.querySelector('[data-x="home"]');
   client.auth.getSession().then(function(r){
    var on=!!(r&&r.data&&r.data.session);window.__tyHasSess=on;
    if(o)o.style.display=on?'':'none';
    if(h)h.textContent=on?'رجوع للرئيسية':'رجوع';
   },function(){
    window.__tyHasSess=false;
    if(o)o.style.display='none';
    if(h)h.textContent='رجوع';
   });
  }catch(e){}
 }
 function mountExit(){
  try{
   if(!document.body)return;
   if(homeMode()){var ex0=exitBar();if(ex0)ex0.remove();var sh0=document.getElementById('tyMenuSheet');if(sh0)sh0.remove();showHome();return}
   var d=buildExit();
   d.style.cssText='position:fixed;top:calc(8px + env(safe-area-inset-top,0px));left:8px;right:auto;z-index:9996;display:flex;gap:8px;align-items:center';
   try{var ha=document.querySelector('#tyMenuSheet [data-x="home"]');if(ha)ha.setAttribute('href',homeURL())}catch(e){}
   paintExit();
  }catch(e){}
 }
 var exitT=null;
 function mountExitSoon(){try{if(exitT)return;exitT=setTimeout(function(){exitT=null;mountExit()},60)}catch(e){}}
 try{
  if(window.MutationObserver){
   var mo=new MutationObserver(function(){mountExitSoon()});
   var armMo=function(){try{if(document.body)mo.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class','style']})}catch(e){}};
   document.addEventListener('DOMContentLoaded',armMo);
   setTimeout(armMo,800);
  }
 }catch(e){}
 document.addEventListener('DOMContentLoaded',mountExit);
 setTimeout(mountExit,300);
 setTimeout(mountExit,900);
 setTimeout(mountExit,1800);
 setTimeout(mountExit,3500);
 window.addEventListener('hashchange',mountExitSoon);
 window.addEventListener('pageshow',mountExitSoon);
 if(homeMode()){showHome()}

 var App=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App;
 if(App&&App.addListener){
  try{
   App.addListener('backButton',function(){
    try{history.back();return}catch(e){}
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
  home:roleHome,
  back:goBackHome,
  refresh:refreshOnce,
  logout:function(o){return client.auth.signOut(o||{scope:'local'})},
  clear:wipe,
  say:say
 };
})();
