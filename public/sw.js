// Minimal service worker so phones offer 'Add to Home Screen' / install. Network only, caches nothing.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',()=>{});
