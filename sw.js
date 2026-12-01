// Service worker بسيط عشان البرنامج يتثبت كتطبيق. مش بيخزن حاجة، فالنسخة الجديدة بتظهر على طول.
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(fetch(e.request)); });
