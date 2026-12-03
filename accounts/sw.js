// Service worker بسيط عشان البرنامج يتثبت كتطبيق. مش بيخزن بيانات، فأي تحديث بيظهر على طول.
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
