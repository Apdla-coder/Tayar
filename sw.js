const C='delivery-v88';
const ASSETS=['./','./login.html','./index.html','./restaurant.html','./quick.html','./admin.html','./superadmin.html','./about.html','./offline.html','./manifest.json','./welcome.js','./app-tour.js','./autofill.js','./install.js','./native-notify.js','./tayar-map.js','./tayar-auth.js','./icon-192.png','./icon-512.png','./logo-orange.png','./logo-dark.png','https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js'];
const NET_MS=8000;
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>Promise.all(ASSETS.map(a=>fetch(new Request(a,{cache:'reload'})).then(r=>{if(r&&r.ok)return c.put(a,r)}).catch(()=>{}))))) });
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim()});
self.addEventListener('push',function(e){
 var d={};try{d=e.data?e.data.json():{}}catch(x){try{d={body:e.data?e.data.text():''}}catch(y){d={}}}
 var t=d.title||'طيّار بنها',b=d.body||'';
 e.waitUntil(self.registration.showNotification(t,{body:b,icon:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',badge:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',dir:'rtl',lang:'ar',tag:d.tag||'tayar',renotify:true,vibrate:[120,60,120],data:{url:(d&&d.url)||'./'}}));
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
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||!(u.origin===location.origin||u.hostname==='cdn.jsdelivr.net'))return;
  const fresh=e.request.mode==='navigate'||(u.origin===location.origin&&/(\.html|\.js|\/)$/.test(u.pathname));
  if(fresh){
    e.respondWith((async()=>{
      try{
        const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),NET_MS);
        const r=await fetch(new Request(e.request.url,{cache:'no-store',credentials:'same-origin',signal:ctl.signal}));
        clearTimeout(t);
        if(r&&r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp)).catch(()=>{});return r}
        if(r&&r.status<500)return r;
      }catch(_){}
      const m=await caches.match(e.request,{ignoreSearch:true});
      if(m)return m;
      return (await caches.match('./offline.html'))||(await caches.match('./index.html'))||Response.error();
    })());
    return;
  }
  e.respondWith((async()=>{
    const m=await caches.match(e.request);
    if(m){fetch(e.request).then(r=>{if(r&&r.ok)caches.open(C).then(c=>c.put(e.request,r))}).catch(()=>{});return m}
    try{const r=await fetch(e.request);if(r&&r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp)).catch(()=>{})}return r}catch(_){return Response.error()}
  })());
});
