// Offline cache for the app shell and data.
const VERSION = '8d08a910b4';
const CACHE = `svocab-${VERSION}`;
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/i18n.js',
  'js/main.js',
  'js/passmatch.js',
  'js/plan.js',
  'js/quiz.js',
  'js/store.js',
  'js/tts.js',
  'js/ui.js',
  'js/views/chrome.js',
  'js/views/home.js',
  'js/views/level.js',
  'js/views/passages.js',
  'js/views/records.js',
  'js/views/settings.js',
  'js/views/study.js',
  'js/views/summary.js',
  'js/views/test.js',
  'js/views/words.js',
  'data/examples.json',
  'data/passages.json',
  'data/ui.ko.json',
  'data/words.json',
  'fonts/bhs-latin.woff2',
  'fonts/fraunces.woff2',
  'fonts/nsr-400.woff2',
  'fonts/nsr-700.woff2',
  'fonts/nsr-800.woff2',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('svocab-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      });
    }),
  );
});
