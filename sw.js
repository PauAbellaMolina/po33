const CACHE = 'crumb-v6';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'lcd.js', 'engine.js', 'sounds.js', 'worklet.js',
  'course.js', 'progress.js', 'school-ui.js', 'school.js', 'school.css', 'art/gear.svg', 'art/school.svg',
  'art/board.svg', 'art/grain.svg', 'art/legends.svg', 'art/panel.svg',
  'art/pot.svg', 'art/ring.svg', 'art/switch.svg',
  'manifest.webmanifest', 'icons/icon.svg', 'icons/180.png', 'icons/192.png', 'icons/512.png'];
self.addEventListener('install', (e) => {
  const requests = FILES.map((path) => new Request(path, { cache: 'reload' }));
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(requests)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('crumb-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Answer from cache so it opens offline. Bump CACHE to ship an update.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { cacheName: CACHE, ignoreSearch: true }).then((hit) => hit || fetch(e.request)));
});
