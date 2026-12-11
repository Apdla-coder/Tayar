/* شريط التحميل الموحّد (شريط أعلى الصفحة + ستارة + سبينر على الأزرار).
   الصفحة تقدر تحدد: window.TAYAR_BARS={veilPe:true|false, markMs:8000, clearOnOff:true|false}. */
(function(){
if(window.TYBU)return;
 var CFG=window.TAYAR_BARS||{};
 var MARK_MS=+CFG.markMs||8000;
 var css='.tybb{position:fixed;left:0;right:0;top:0;height:3px;z-index:9999;overflow:hidden;pointer-events:none;opacity:0;transition:opacity .18s}'+
  '.tybb.on{opacity:1}'+
  '.tybb i{position:absolute;top:0;bottom:0;width:40%;background:linear-gradient(90deg,transparent,#ff6b1a,transparent);animation:tybbm 1.1s linear infinite}'+
  '@keyframes tybbm{0%{left:-40%}100%{left:100%}}'+
  '.tysp{display:inline-block;width:13px;height:13px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:tyspin .7s linear infinite;vertical-align:-2px}'+
  '@keyframes tyspin{to{transform:rotate(360deg)}}'+
  '.tybw{position:fixed;inset:0;pointer-events:none;z-index:9998;display:flex;align-items:center;justify-content:center;background:rgba(9,11,15,.18);opacity:0;transition:opacity .15s;pointer-events:none}'+
  '.tybw.on{opacity:1;pointer-events:'+(CFG.veilPe===false?'none':'auto')+'}'+
  '.tybw div{background:#fff;color:#1b1f27;border-radius:14px;padding:14px 18px;font:inherit;font-weight:800;font-size:14px;box-shadow:0 10px 30px rgba(0,0,0,.25);display:flex;gap:10px;align-items:center;direction:rtl}';
 var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
 var bar=document.createElement('div');bar.className='tybb';bar.innerHTML='<i></i>';
 var bgUntil=0;
 var veil=null,spins=[],depth=0,showT=null,veilT=null,lastStart=0,wdT=null;
 function clearSpinMarks(){try{var bs=document.querySelectorAll('button,[role="button"]');for(var i=0;i<bs.length;i++){var b=bs[i];if(b.__sp){try{b.innerHTML=b.__sp.h;delete b.__sp}catch(e){}}}}catch(e){}}
 function clearSpins(){spins.forEach(function(b){try{b.disabled=false;if(b.__h!=null){b.innerHTML=b.__h;delete b.__h}}catch(e){}});spins=[]}
 function off(){clearTimeout(showT);clearTimeout(veilT);clearTimeout(wdT);bar.classList.remove('on');if(veil){veil.remove();veil=null}clearSpins();if(CFG.clearOnOff)clearSpinMarks()}
 function show(msg){
  if(!bar.isConnected)document.body.appendChild(bar);
  bar.classList.add('on');
  if(msg){clearTimeout(veilT);veilT=setTimeout(function(){if(veil)veil.remove();veil=document.createElement('div');veil.className='tybw on';veil.innerHTML='<div><span class="tysp"></span>'+msg+'</div>';document.body.appendChild(veil);veil._t0=Date.now()},450);
   clearTimeout(wdT);wdT=setTimeout(function(){if(depth>0){depth=0;off()}},12000)}
 }
 window.TYBU={
  start:function(m){if(depth>0&&Date.now()-lastStart>20000){depth=0;off()}lastStart=Date.now();depth++;
   if(depth===1&&Date.now()>=bgUntil){clearTimeout(showT);
    showT=setTimeout(function(){
     /* الشريط الرفيع بس للطلبات اللي بتشتغل لوحدها في الخلفية، والستارة الكبيرة بس لما الصفحة تطلبها بنص */
     if(m)show(m);
     else{if(!bar.isConnected)document.body.appendChild(bar);bar.classList.add('on')}
    },250)}},
  end:function(){depth--;if(depth<=0){depth=0;off()}},
  page:function(m){show(m);return function(){off()}},
    spin:function(b){
   if(!b||b.__sp)return function(){};
   try{b.__sp={h:b.innerHTML,d:Date.now()};b.innerHTML='<span class="tysp"></span>'}catch(e){return function(){}}
   var done=function(){try{if(b.__sp){b.innerHTML=b.__sp.h;delete b.__sp}}catch(e){}};
   return done;
  },
  off:off,
  mute:function(ms){bgUntil=Date.now()+(ms||6000)}
 };
 setInterval(function(){
  try{
   var bs=document.querySelectorAll('button,[role="button"]'),t=Date.now();
   for(var i=0;i<bs.length;i++){var b=bs[i];
    if(!b.__sp)continue;
    if(t-b.__sp.d<MARK_MS)continue;
    try{b.innerHTML=b.__sp.h;delete b.__sp}catch(e){}
   }
  }catch(e){}
 },4000);

 if(window.sb&&sb.from&&sb.rpc){
  var F=sb.from.bind(sb),R=sb.rpc.bind(sb);
  sb.from=function(t){
   var q=F(t);if(!q||!q.then)return q;var w=false;
   ['insert','update','delete','upsert'].forEach(function(m){if(typeof q[m]!=='function')return;var f=q[m].bind(q);q[m]=function(){w=true;return f.apply(null,arguments)}});
   var th=q.then.bind(q);
   q.then=function(a,b){
    var isW=w;w=false;
    if(!isW)return th(a,b);
    window.TYBU.start();
    return th(function(r){window.TYBU.end();return a?a(r):r},function(e){window.TYBU.end();return b?b(e):Promise.reject(e)})};
   return q};
  sb.rpc=function(){
   var p=R.apply(null,arguments);if(!p||!p.then)return p;
   var th=p.then.bind(p);
   window.TYBU.start();
   return th(function(r){window.TYBU.end();return r},function(e){window.TYBU.end();return Promise.reject(e)})};
 }
 
})();
