// จำหน้าเกมไว้ เปิดได้แม้ไม่มีอินเทอร์เน็ต มีเน็ตใช้ของใหม่เสมอ
const NAME = 'lomwong';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(clients.claim().then(() => caches.open(NAME)).then((c) => c.add('./'))));
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(NAME).then((c) => c.put('./', copy))); }
    return r;
  }).catch(() => caches.match('./')));
});
