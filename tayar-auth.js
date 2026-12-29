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
 window.TAYAR_BUILD='TYBU-2026-12-30-p';

 var refreshing=null,kicked=false,checking=false,lastCheck=0;

 function tok(){try{return localStorage.getItem('tayar_ptok')||localStorage.getItem(TKEY)||''}catch(e){return ''}}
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
 var HOME={sa:'superadmin.html',admin:'login.html',rest:'restaurant.html',cap:'index.html'};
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
 function roleOf(sess){
  return Promise.resolve().then(function(){
   if(!sess||!sess.user||!sess.user.id)return '';
   var errs=0;
   return client.from('platform_admins').select('user_id').eq('user_id',sess.user.id).limit(1).then(function(pa){
    if(pa&&!pa.error&&(pa.data||[]).length)return 'sa';
    if(pa&&pa.error)errs++;
    return client.from('office_members').select('office_id,role,status,offices(kind)').eq('user_id',sess.user.id).eq('status','active').limit(5).then(function(om){
     if(om&&om.error)errs++;
     var rows=(om&&!om.error&&om.data)||[];
     for(var i=0;i<rows.length;i++){var k=(rows[i].offices&&rows[i].offices.kind)||'';if(k==='restaurant')return 'rest'}
     if(rows.length)return 'admin';
     return errs>=2?'':'cap';
    },function(){return errs>=1?'':'cap'});
   },function(){return ''});
  }).catch(function(){return ''});
 }
 function checkRole(sess){
  if(!sess||kicked)return Promise.resolve(false);
  if(sess.user&&sess.user.is_anonymous)return Promise.resolve(false);
  var now=Date.now();if(now-lastCheck<8000)return Promise.resolve(false);lastCheck=now;
  return roleOf(sess).then(function(got){
   if(!got)return false;
   if(got===ROLE||got==='sa'||ROLE==='quick')return false;
   var h=HOME[got];
   if(!h)return false;
   return goHome(got,sess);
  }).catch(function(){return false});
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

 var STAFFK='';
 try{STAFFK=(new URLSearchParams(location.search).get('k')||'')||(localStorage.getItem('tayar_staff_k')||'')}catch(e){STAFFK=''}
 /* كود الستاف (?s=): لازم الصفحة تفضل مفتوحة لحد ما يكتب الكود — مش تتحول للوجين */
 var STAFFS='';
 try{STAFFS=(new URLSearchParams(location.search).get('s')||'')||(localStorage.getItem('tayar_staff_s')||'')}catch(e){STAFFS=''}
 function staffWait(){return ROLE==='rest'&&(!!STAFFK||!!STAFFS)}
 var HADSESS=false;
try{
  client.auth.onAuthStateChange(function(ev,sess){
   if(sess)HADSESS=true;
   if(!sess){
    /* جلسة خلصت أو اتطرد بعد ما كان فيه جلسة: امسح مفاتيح الستاف وروح للوجين
       (لو الصفحة لسه على شاشة كود الستاف من غير جلسة خالص، سيبها زي ما هي) */
    if(ev==='SIGNED_OUT'||HADSESS){
     try{localStorage.removeItem('tayar_staff_k');localStorage.removeItem('tayar_staff_s')}catch(e){}
     STAFFK='';STAFFS='';
     try{location.replace('login.html')}catch(e){}
     return;
    }
    if(staffWait())return;try{location.replace('login.html')}catch(e){}return}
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
  return Promise.resolve(HOME[ROLE]||null);
 }
 function here(p){return location.pathname.replace(/\/+$/,'').split('/').pop()===p}
 function homeMode(){try{return /(^|[?&#])home(=1)?(&|$)/.test((location.search||'')+'&'+(location.hash||''))}catch(e){return false}}
 function openPicker(){try{if(!document.getElementById('lg'))return;document.getElementById('lg').classList.add('on')}catch(e){}}
 function showHome(){
  var fire=function(){try{if(window.Welcome&&Welcome.open)Welcome.open(0)}catch(e){}};
  fire();setTimeout(fire,400);setTimeout(fire,1200);setTimeout(fire,2600);
 }
 function showPicker(){
  var fire=function(){openPicker();try{if(window.Welcome&&Welcome.close)Welcome.close()}catch(e){}try{if(window.AppTour&&AppTour.close)AppTour.close()}catch(e){}};
  fire();setTimeout(fire,150);setTimeout(fire,500);setTimeout(fire,1200);setTimeout(fire,2400);setTimeout(fire,4000);
 }
 function goBackHome(){
  roleHome().then(function(h){
   if(h&&!here(h)){location.href=h;return}
   try{history.back()}catch(e){}
  });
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
 try{window.TayarWipe=wipeSession}catch(e){}
 function tayarMenuHome(){return homeURL()}
function tayarMenuOut(){try{wipeSession()}catch(e){};setTimeout(function(){try{location.replace('login.html')}catch(e){try{location.href='login.html'}catch(e2){}}},120)}
try{window.TayarMenu={home:tayarMenuHome,out:tayarMenuOut}}catch(e){}
function homeURL(){try{return location.origin+location.pathname.replace(/[^\/]*$/,'')+'index.html?home=1'}catch(e){return 'index.html?home=1'}}
 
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
