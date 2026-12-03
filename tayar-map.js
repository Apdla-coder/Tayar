(function(){
var ZONES=[
['محطة قطار بنها',30.4561,31.1810],
['وسط البلد',30.4625,31.1841],
['شارع الجمهورية',30.4640,31.1840],
['كوبري بنها',30.4700,31.1900],
['منطقة الفلل',30.4802,31.1807],
['جامعة بنها',30.4760,31.1968],
['كفر الجزار',30.4742,31.1710],
['كفر سعد',30.4877,31.1953],
['مستشفى بنها الجامعي',30.4695,31.1785],
['الإسكان الاجتماعي',30.4520,31.2060],
['طريق مصر إسكندرية',30.4560,31.1700],
['كفر فرسيس',30.4131,31.2106],
['ميت العطار',30.4348,31.1349],
['طوخ',30.3541,31.2010],
['كفر شكر',30.5478,31.2594],
['قليوب',30.1789,31.2064],
['شبين القناطر',30.3125,31.3176]
];
(function(){try{var cz=JSON.parse(localStorage.getItem('tayar_map_custom')||'[]');cz.forEach(function(z){ZONES.push(z)})}catch(e){}try{var m=JSON.parse(localStorage.getItem('tayar_map_zones')||'{}');ZONES.forEach(function(z){if(m[z[0]]){z[1]=m[z[0]][0];z[2]=m[z[0]][1]}})}catch(e){}})();
var K='tayar_map_dest';
function ls(){try{return JSON.parse(localStorage.getItem(K)||'{}')}catch(e){return {}}}
function sv(m){try{localStorage.setItem(K,JSON.stringify(m))}catch(e){}}
function toast(t){try{TY.toast(t)}catch(e){try{alert(t)}catch(x){}}}
function hav(a,b,c,d){var R=6371000,r=Math.PI/180,x=(c-a)*r,y=(d-b)*r,h=Math.sin(x/2)*Math.sin(x/2)+Math.cos(a*r)*Math.cos(c*r)*Math.sin(y/2)*Math.sin(y/2);return 2*R*Math.asin(Math.sqrt(h))}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function norm(s){return String(s||'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[ً-ْـ]/g,'')}
function guess(addr){var a=norm(addr),b=null,bl=0;for(var i=0;i<ZONES.length;i++){var n=norm(ZONES[i][0]);if(a.indexOf(n)>-1&&n.length>bl){b=ZONES[i];bl=n.length}}return b}
function actives(){var a=[];try{(orders||[]).forEach(function(o){if(!o.done&&!o.cancelled)a.push(o)})}catch(e){}return a}
function findOrder(id){try{for(var i=0;i<orders.length;i++){if(orders[i].id===id)return orders[i]}}catch(e){}return null}
function stopFor(o){
var m=ls()[o.id];
if(m){
for(var i=0;i<ZONES.length;i++){if(ZONES[i][0]===m.z)return{t:ZONES[i][0]+'، بنها، القليوبية',c:{lat:ZONES[i][1],lng:ZONES[i][2]}}}
return{t:m.lat.toFixed(6)+','+m.lng.toFixed(6),c:{lat:m.lat,lng:m.lng}}}
var a=String(o.addr||'').replace(/^\s+|\s+$/g,'');
if(!a)return null;
var z=guess(a);
return{t:a+'، بنها، القليوبية',c:z?{lat:z[1],lng:z[2]}:null}}
function order(from,list){var rest=list.slice(),out=[],cur=from;while(rest.length){var b=0,bd=1e12;rest.forEach(function(s,i){var d=hav(cur.lat,cur.lng,s.c.lat,s.c.lng);if(d<bd){bd=d;b=i}});var s=rest.splice(b,1)[0];out.push(s);cur={lat:s.c.lat,lng:s.c.lng}}return out}
function gurl(stops){
var pts=stops.map(function(s){return s.t});
var u='https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+encodeURIComponent(pts[pts.length-1]);
if(pts.length>1)u+='&waypoints='+encodeURIComponent(pts.slice(0,-1).join('|'));
return u}
function openMaps(u,w){
if(/Android/i.test(navigator.userAgent)){
var p=u.indexOf('?');
var iv='intent://www.google.com/maps/dir/'+u.slice(p)+'#Intent;scheme=https;package=com.google.android.apps.maps;S.browser_fallback_url='+encodeURIComponent(u)+';end';
try{if(w)w.close()}catch(e){}
setTimeout(function(){try{if(document.visibilityState!=='hidden')location.href=u}catch(e){}},1800);
try{location.href=iv}catch(e){try{location.href=u}catch(x){}}
return}
try{if(w){w.location.href=u;return}}catch(e){}
try{var w2=window.open(u,'_blank');if(w2)return}catch(e){}
try{location.href=u}catch(e){}}
function gm(){
var isAnd=/Android/i.test(navigator.userAgent);
var w=null;
if(!isAnd){try{w=window.open('about:blank','_blank')}catch(e){}}
function go(pos){
var items=[];actives().forEach(function(o){var s=stopFor(o);if(s)items.push({o:o,t:s.t,c:s.c})});
if(!items.length){try{if(w)w.close()}catch(e){}toast('مفيش أوردر ليه مكان. اكتب عنوان الأوردر أو احفظ نقطته بـ 📍');return}
var wc=items.filter(function(x){return x.c}),nc=items.filter(function(x){return !x.c});
var from=pos||(wc[0]?wc[0].c:{lat:30.4660,lng:31.1850});
var stops=order(from,wc).concat(nc);
if(stops.length>9){stops=stops.slice(0,9);toast('جوجل بياخد ٩ وقفات بس. ضفنا الأقرب ليك')}
openMaps(gurl(stops),w)}
if(navigator.geolocation){var done=false;var t=setTimeout(function(){if(!done){done=true;go(null)}},4500);
try{navigator.geolocation.getCurrentPosition(function(p){if(!done){done=true;clearTimeout(t);go({lat:p.coords.latitude,lng:p.coords.longitude})}},function(){if(!done){done=true;clearTimeout(t);go(null)}},{enableHighAccuracy:true,timeout:4000,maximumAge:60000})}catch(e){if(!done){done=true;clearTimeout(t);go(null)}}}
else go(null)}
function fillSel(sel,oid){
var m=ls()[oid],cur='',pin=false,g=null;
if(m){for(var i=0;i<ZONES.length;i++){if(ZONES[i][0]===m.z)cur=m.z}if(!cur)pin=true}
else{var o=findOrder(oid);if(o)g=guess(o.addr)}
var h='<option value="">'+(pin?'📍 نقطة محفوظة':(cur?esc(cur):(g?'تخمين: '+esc(g[0])+' (راجعها)':'اختار المنطقة')))+'</option>';
h+=ZONES.map(function(z,j){return'<option value="'+j+'">'+esc(z[0])+'</option>'}).join('');
sel.innerHTML=h}
function inj(){
try{
var bs=document.querySelectorAll('button[onclick]');
for(var i=0;i<bs.length;i++){var b=bs[i];var oc=b.getAttribute('onclick')||'';
if(b.getAttribute('data-gm'))continue;
var mm=oc.match(/TMAP\.open\((\d+)\)/);
if(mm){b.setAttribute('data-gm','1');if(b.parentNode)b.parentNode.removeChild(b);continue}
mm=oc.match(/(?:^|[^\w.])tg\((\d+)\)/);if(!mm)continue;
b.setAttribute('data-gm','1');
var oid=+mm[1];
var fo=findOrder(oid);if(fo&&(fo.done||fo.cancelled))continue;
var g=document.createElement('button');g.type='button';g.className='ed';g.textContent='افتح في خرائط جوجل 🧭';
g.setAttribute('style','flex:1 1 100%;background:#1a73e8!important;color:#fff!important;font-weight:800;border:0!important');
g.addEventListener('click',function(ev){ev.preventDefault();ev.stopPropagation();gm()});
var w=document.createElement('div');w.setAttribute('style','flex:1 1 100%;display:flex;gap:8px;margin-top:6px');
var sel=document.createElement('select');
sel.setAttribute('style','flex:1;min-width:0;font:inherit;padding:10px;border-radius:12px;border:1px solid #8886;background:transparent;color:inherit');
sel.setAttribute('data-oid',oid);
fillSel(sel,oid);
sel.addEventListener('change',function(){var s=this;if(s.value==='')return;var z=ZONES[+s.value];if(!z)return;var m2=ls();m2[s.getAttribute('data-oid')]={lat:z[1],lng:z[2],z:z[0]};sv(m2);toast('اتحفظت منطقة الأوردر: '+z[0]);fillSel(s,+s.getAttribute('data-oid'))});
var pb=document.createElement('button');pb.type='button';pb.textContent='📍';pb.title='احفظ مكاني الحالي كمكان الأوردر';
pb.setAttribute('style','flex:none;border:1px solid #8886;background:transparent;color:inherit;border-radius:12px;padding:10px 13px;font:inherit');
pb.setAttribute('data-oid',oid);
pb.addEventListener('click',function(){var self=this,oid2=+self.getAttribute('data-oid');self.textContent='…';
navigator.geolocation.getCurrentPosition(function(ps){var m3=ls();m3[oid2]={lat:ps.coords.latitude,lng:ps.coords.longitude,z:'نقطة محفوظة'};sv(m3);self.textContent='📍';toast('اتحفظ مكان الأوردر من موقعك الحالي');var s2=self.parentNode.querySelector('select');if(s2)fillSel(s2,oid2)},function(){self.textContent='📍';toast('مش قادر أوصل لموقعك. اتأكد إن الـGPS شغال وإنك سمحت للتطبيق')},{enableHighAccuracy:true,timeout:8000,maximumAge:0})});
w.appendChild(sel);w.appendChild(pb);
var pn=b.parentNode;pn.insertBefore(w,pn.firstChild);pn.insertBefore(g,w)}
}catch(e){}}
var _mo=null;
function watch(){if(_mo||!document.body)return;try{_mo=new MutationObserver(function(){inj()});_mo.observe(document.body,{childList:true,subtree:true})}catch(e){}inj()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch);else watch();
window.TMAP={gm:gm,open:gm,zones:ZONES};
})();
