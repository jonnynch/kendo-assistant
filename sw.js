// Offline-first service worker: precaches the app shell, serves cache first.
// Bump CACHE whenever any listed file changes so installed copies update.
const CACHE = 'kendo-assistant-v5';
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'src/core/activity.js',
  'src/core/constants.js',
  'src/core/dates.js',
  'src/core/engine.js',
  'src/core/equipment.js',
  'src/core/gaps.js',
  'src/core/instructions.js',
  'src/core/load.js',
  'src/core/progression.js',
  'src/core/records.js',
  'src/core/seed.js',
  'src/core/timer.js',
  'src/data/backends.js',
  'src/data/migrations.js',
  'src/data/repository.js',
  'src/data/service.js',
  'src/data/validate.js',
  'src/ui/activity.js',
  'src/ui/alert.js',
  'src/ui/app.js',
  'src/ui/components.js',
  'src/ui/dialogs.js',
  'src/ui/dom.js',
  'src/ui/format.js',
  'src/ui/history.js',
  'src/ui/instructions.js',
  'src/ui/library.js',
  'src/ui/settings.js',
  'src/ui/today.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))),
  );
});
