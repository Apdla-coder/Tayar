/* طيّار — توجيه موحّد + قايمة الشاشات لصاحب المنصة
   ملف واحد بيحدد خريطة الأدوار→الصفحات، والتوجيه، والقايمة اللي بتظهر لصاحب المنصة بس.
   مسارات اللينكات المباشرة (?s= / ?k=) مش بتتلمس من هنا. */
(function(){
 var MAP={sa:'superadmin.html',rest:'restaurant.html',cap:'index.html'};
 var LBL={sa:'لوحة المالك',rest:'شاشة المطعم',cap:'تطبيق الكابتن'};
 function SB(){return window.TAYAR_SB||window.sb||null}
 function cur(){var p=String((location.pathname||'')).split('/').pop().toLowerCase();return p||'index.html'}
 function page(r){return MAP[r]||null}
 function at(r){return cur()===MAP[r]}
 function session(){
  return new Promise(function(res){
   try{var c=SB();if(!c)return res(null);
    c.auth.getSession().then(function(r){res((r&&r.data&&r.data.session)||null)},function(){res(null)});
   }catch(e){res(null)}
  });
 }
 function role(){
  return session().then(function(s){
   if(!s||!s.user||!s.user.id)return null;
   var c=SB(),uid=s.user.id;
   var paP=new Promise(function(res){try{c.from('platform_admins').select('user_id').eq('user_id',uid).limit(1).then(function(r){res(!!(r&&r.data&&r.data.length))},function(){res(false)})}catch(e){res(false)}});
   return paP.then(function(isPa){
    if(isPa)return 'sa';
    return new Promise(function(res){
     try{c.from('office_members').select('role,status,offices(kind)').eq('user_id',uid).eq('status','active').limit(3).then(function(r){
      var rows=(r&&r.data)||[];
      for(var i=0;i<rows.length;i++){if(String((rows[i].offices&&rows[i].offices.kind)||'')==='restaurant')return res('rest')}
      for(var j=0;j<rows.length;j++){if(String(rows[j].role||'')==='admin')return res('admin')}
      res('cap');
     },function(){res('cap')});
     }catch(e){res('cap')}
    });
   });
  });
 }
 function go(r){
  var h=MAP[r];
  if(!h||at(r))return false;
  try{location.replace(h);return true}catch(e){try{location.href=h}catch(e2){}return true}
 }
 function home(){return role().then(function(r){return MAP[r]||MAP.cap})}
 function pill(){
  var b=document.createElement('button');
  b.id='trSw';
  b.type='button';
  b.textContent='⇄ الشاشات';
  b.style.cssText='position:fixed;left:12px;bottom:14px;z-index:9998;border:1px solid rgba(255,255,255,.18);background:rgba(20,26,38,.92);color:#e9eefb;font:inherit;font-size:12px;font-weight:800;padding:9px 13px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.35);direction:rtl';
  b.onclick=function(e){try{e.stopPropagation()}catch(x){}open()};
  return b;
 }
 function open(){
  try{var old=document.getElementById('trSwSheet');if(old){old.remove();return}}catch(e){}
  var d=document.createElement('div');
  d.id='trSwSheet';
  d.style.cssText='position:fixed;inset:0;z-index:10000;background:rgba(6,10,18,.62);display:flex;align-items:flex-end;justify-content:center';
  var box=document.createElement('div');
  box.style.cssText='background:#141a26;color:#e9eefb;border-radius:18px 18px 0 0;padding:14px;width:100%;max-width:460px;direction:rtl;box-shadow:0 -10px 30px rgba(0,0,0,.4)';
  box.innerHTML='<div style="font-size:14px;font-weight:900;margin-bottom:10px">الشاشات</div>';
  var cr=cur();
  ['sa','rest','cap'].forEach(function(r){
   var b=document.createElement('button');
   b.type='button';
   b.textContent=(LBL[r]||r)+(cur()===MAP[r]?'  ✓':'');
   b.style.cssText='display:block;width:100%;text-align:right;margin-bottom:8px;padding:13px 14px;border-radius:12px;font:inherit;font-size:14px;font-weight:800;border:1px solid rgba(255,255,255,.12);background:'+(cur()===MAP[r]?'#2b6cff':'#1b2436')+';color:#fff';
   b.onclick=function(){d.remove();go(r)};
   box.appendChild(b);
  });
  var x=document.createElement('button');
  x.type='button';x.textContent='إغلاق';
  x.style.cssText='display:block;width:100%;padding:11px;border-radius:12px;font:inherit;font-size:13px;border:0;background:transparent;color:#93a0b8';
  x.onclick=function(){d.remove()};
  box.appendChild(x);
  d.appendChild(box);
  d.onclick=function(e){if(e.target===d)d.remove()};
  document.body.appendChild(d);
 }
 function init(){
  try{
   if(/[?&]noswitch=1/.test(String(location.search||'')))return;
   session().then(function(s){
    if(!s||!s.user||!s.user.id)return;
    var c=SB();if(!c)return;
    /* لو دور الحساب متخزن على الجهاز، مش محتاجين نسأل السيرفر عشان نعرف نعرض الزرار ولا لأ */
    try{var cc=JSON.parse(localStorage.getItem('tayar_role_'+s.user.id)||'null');
     if(cc&&cc.r&&cc.r!=='sa')return;
     if(cc&&cc.r==='sa'){if(!document.getElementById('trSw'))document.body.appendChild(pill());return}
    }catch(e){}
    try{c.from('platform_admins').select('user_id').eq('user_id',s.user.id).limit(1).then(function(r){
     if(!(r&&r.data&&r.data.length))return;
     if(document.getElementById('trSw'))return;
     document.body.appendChild(pill());
    },function(){})}catch(e){}
   });
  }catch(e){}
 }
 window.TayarRouter={page:page,role:role,go:go,home:home,session:session,map:MAP,labels:LBL,switcher:init};
 if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',function(){setTimeout(init,500)})}
 else{setTimeout(init,500)}
})();
