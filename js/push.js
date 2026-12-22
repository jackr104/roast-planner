/* Alerts for a locked phone. The server only ever sees job titles and times, and forgets them once they're sent. */
(function(){
const b64=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');const r=atob(s+'==='.slice((s.length+3)%4));return Uint8Array.from(r,c=>c.charCodeAt(0))};
const API=(self.ROAST_API||'')+'api/';
const ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform=='MacIntel'&&navigator.maxTouchPoints>1);
const installed=()=>matchMedia('(display-mode:standalone)').matches||navigator.standalone===true;
let key=null,reg=null;
const P={ios,installed,server:false,ok:null,
 async init(){
  try{if('serviceWorker'in navigator&&/^http/.test(location.protocol))reg=await navigator.serviceWorker.register('sw.js')}catch(e){}
  try{const r=await fetch(API+'key',{cache:'no-store'});if(r.ok&&/json/.test(r.headers.get('content-type')||'')){key=(await r.json()).key;P.server=!!key}}catch(e){}
  return P.server},
 get able(){return !!(reg&&reg.pushManager&&'Notification'in self)},
 get on(){return P.able&&P.server&&Notification.permission=='granted'},
 get blocked(){return P.able&&Notification.permission=='denied'},
 async ask(){if(!P.able)return false;return (await Notification.requestPermission())=='granted'},
 async sub(){const r=await navigator.serviceWorker.ready;let s=await r.pushManager.getSubscription();
  if(s&&s.options&&s.options.applicationServerKey){const a=new Uint8Array(s.options.applicationServerKey),b=b64(key);if(a.length!=b.length||a.some((x,i)=>x!=b[i])){await s.unsubscribe();s=null}}
  return s||r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64(key)})},
 async send(id,jobs){if(!P.on)return null;
  try{const sub=await P.sub();const r=await fetch(API+'jobs/'+id,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({sub,jobs,url:location.origin+location.pathname})});P.ok=r.ok}catch(e){P.ok=false}
  return P.ok},
 async stop(id){if(P.server)try{await fetch(API+'jobs/'+id,{method:'DELETE'})}catch(e){}}
};
self.Push=P;
})();
