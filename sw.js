const CACHE = 'x-learning-v5';

// Add every new app file here so it works offline.
const FILES = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'icons/icon.svg',
  'src/main.js',
  'src/session.js',
  'src/state.js',
  'src/levels.js',
  'src/difficulty.js',
  'src/speech.js',
  'src/robot.js',
  'src/sync.js',
  'src/config.js',
  'src/games/common.js',
  'src/games/countpop.js',
  'src/games/feedx.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((hit) => hit || fetch(event.request))
  );
});
