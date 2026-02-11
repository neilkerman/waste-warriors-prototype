/* Basic service worker for offline-first (prototype)
   Note: To test, serve files via http(s). */
const CACHE = "waste-warrior-v3";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js"
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS);
    self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    if(hit) return hit;
    try{
      const fresh = await fetch(req);
      if(req.method === "GET" && fresh && fresh.status === 200){
        cache.put(req, fresh.clone());
      }
      return fresh;
    }catch(err){
      // Fallback to cached shell
      return cache.match("./index.html");
    }
  })());
});
