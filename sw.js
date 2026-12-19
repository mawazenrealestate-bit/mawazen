// Service worker بسيط عشان البرنامج يتثبت كتطبيق.
// بيتعامل مع ملفات البرنامج نفسه بس، وبيسيب الاتصال بقاعدة البيانات يروح مباشرة.
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || u.pathname.includes('/videos/')) return;
  e.respondWith(fetch(e.request));
});
