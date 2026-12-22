const V='roast-next-1',FILES=['./','index.html','engine.js','push.js','app.js','manifest.webmanifest','icons.js','../icon-192.png','../icon-180.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!=V&&x.startsWith('roast-next')).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// Fresh copy when there's signal, saved copy after 3 s or with none. Kitchens have bad wifi.
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!='GET'||u.origin!=location.origin||u.pathname.includes('/api/'))return;
 e.respondWith((async()=>{const c=await caches.open(V),old=()=>c.match(e.request,{ignoreSearch:true});
  const net=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r});net.catch(()=>{});
  try{return await Promise.race([net,new Promise((_,n)=>setTimeout(n,3000))])}catch(x){return(await old())||net}})())});
self.addEventListener('push',e=>{let n={title:'Roast Planner'};try{n=e.data.json().notification||n}catch(x){}
 e.waitUntil(self.registration.showNotification(n.title,{body:n.body,tag:n.tag,renotify:!!n.tag,icon:'../icon-192.png',data:{url:n.navigate}}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(c=>c.length?c[0].focus():self.clients.openWindow(e.notification.data&&e.notification.data.url||'./')))});
