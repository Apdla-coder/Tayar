const C='delivery-v409';
const ASSETS=['./','./login.html','./reset.html','./index.html','./restaurant.html','./quick.html','./admin.html','./superadmin.html','./about.html','./privacy.html','./offline.html','./manifest.json','./app-tour.js','./autofill.js','./install.js','./native-notify.js','./push-register.js','./update-bar.js','./tayar-map.js','./tayar-auth.js','./router.js','./icon-192.png','./icon-512.png','./logo-orange.png','./logo-dark.png','./supabase.js','./tayar-notify.js','./tayar-bars.js','./pilot.png','./onboard.js','./cap-card.js','./c.html','./x9k2.html','./x9k2.webmanifest','./x9k2-maskable-512.png','./vendor/qrcode.js','./vendor/jsqr.js','./assets/tayar-chime.mp3','./assets/tayar-ring.mp3','./assets/poses/01-wave.png','./assets/poses/02-point.png','./assets/poses/03-think.png','./assets/poses/04-clipboard.png','./assets/poses/05-phone.png','./assets/poses/06-salute.png','./assets/poses/07-crossed.png','./assets/poses/08-celebrate.png','./assets/poses/09-present.png','./assets/poses/10-thumb.png'];
const NET_MS=8000;
/* الصفحات بتتحول 308 من /x.html لـ/x على الاستضافة، فالرد المحول كان بيترمي ومش بيتكاش.
   دلوقتي بنحفظه بالمفتاحين (المسار النهائي + المطلوب) عشان الاوفلاين يلاقيه. */
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>Promise.all(ASSETS.map(a=>fetch(new Request(a,{cache:'reload'})).then(r=>{if(!r||!r.ok)return;var k=a;try{if(r.redirected)k=new URL(r.url).pathname}catch(_){}var c1=r.clone(),c2=r.clone();return c.put(k,c1).then(function(){if(k!==a)return c.put(a,c2)}).catch(function(){})}).catch(()=>{}))))) });
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('push',function(e){
 var d={};try{d=e.data?e.data.json():{}}catch(x){try{d={body:e.data?e.data.text():''}}catch(y){d={}}}
 var t=d.title||'طيّار بنها',b=d.body||'';
 e.waitUntil(self.registration.showNotification(t,{body:b,icon:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',badge:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',dir:'rtl',lang:'ar',tag:d.tag||(d.kind?('tayar-'+d.kind):'tayar'),renotify:true,vibrate:[120,60,120],data:{url:(d&&d.url)||'./'}}));
});
self.addEventListener('notificationclick',function(e){
 e.notification.close();
 var u=(e.notification.data&&e.notification.data.url)||'./';
 e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(list){
  for(var i=0;i<list.length;i++){try{list[i].focus();if(list[i].navigate)list[i].navigate(u);return}catch(x){}}
  return self.clients.openWindow(u);
 }));
});
self.addEventListener('message',e=>{
  const d=e.data||{};
  if(d.type==='VER'){const p=(e.ports&&e.ports[0])||e.source;if(p&&p.postMessage)p.postMessage({type:'VER',v:C})}
  else if(d.type==='SKIP_WAITING'){self.skipWaiting()}
});
/* صفحة صغيرة بدل الرد الفاضي: التنقل مستحيل يطلع ERR_FAILED */
function retryPage(u){
 const h='<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>طيّار بنها</title><body style="margin:0;background:#0b0e14;color:#fff;font:16px system-ui,-apple-system,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center"><div style="padding:26px"><div style="font-size:42px;line-height:1">📶</div><p style="font-weight:800;margin:14px 0 6px;font-size:18px">النت مش واصل</p><p style="opacity:.72;margin:0 0 20px;font-size:14px">اتأكد من الإنترنت وجرّب تاني</p><a href="'+u+'" style="display:inline-block;background:#ff6b1a;color:#fff;text-decoration:none;font-weight:800;padding:13px 26px;border-radius:12px">جرّب تاني</a></div></body></html>';
 return new Response(h,{status:200,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
}
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||!(u.origin===location.origin||u.hostname==='cdn.jsdelivr.net'))return;
  const isVer=u.origin===location.origin&&/\/build\.txt$/.test(u.pathname);
  const fresh=e.request.mode==='navigate'||(u.origin===location.origin&&/(\.html|\.js|\/)$/.test(u.pathname))||isVer;
  if(fresh){
    e.respondWith((async()=>{
      try{
        const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),NET_MS);
        const r=await fetch(new Request(e.request.url,{cache:'no-store',credentials:'same-origin',signal:ctl.signal}));
        clearTimeout(t);
        if(r&&r.ok){
          if(r.redirected){
            try{const r2=await fetch(new Request(r.url,{cache:'no-store',credentials:'same-origin'}));if(r2&&r2.ok&&!r2.redirected)return r2}catch(_){}
            return r;
          }
          if(!isVer){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp)).catch(()=>{})}
          return r
        }
        if(r&&r.status<500)return r;
      }catch(_){}
      const m=await caches.match(e.request,{ignoreSearch:true});
      if(m&&!m.redirected)return m;
      return (await caches.match('./offline.html'))||(await caches.match('/offline'))||(await caches.match('./index.html'))||(await caches.match('/'))||retryPage(e.request.url);
    })());
    return;
  }
  e.respondWith((async()=>{
    const m=await caches.match(e.request,{ignoreSearch:true});
    if(m){fetch(e.request).then(r=>{if(r&&r.ok&&!r.redirected)caches.open(C).then(c=>c.put(e.request,r))}).catch(()=>{});return m}
    try{const r=await fetch(e.request);if(r&&r.ok&&!r.redirected){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp)).catch(()=>{})}return r}catch(_){return Response.error()}
  })());
});
