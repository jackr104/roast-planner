// The preview is now the main app. This removes the preview's leftovers.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('roast-next')).map(x=>caches.delete(x)))).then(()=>self.registration.unregister())));
