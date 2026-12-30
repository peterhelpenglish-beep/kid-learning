const BUILD = '__BUILD__';
const PREFIX = 'x-learning-';
const CACHE = PREFIX + (BUILD.startsWith('__') ? 'dev' : BUILD);

// Add every new app file here so it works offline.
const FILES = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-512-maskable.png',
  'src/main.js',
  'src/session.js',
  'src/state.js',
  'src/levels.js',
  'src/difficulty.js',
  'src/speech.js',
  'src/robot.js',
  'src/sync.js',
  'src/config.js',
  'src/parent.js',
  'src/placement.js',
  'src/placement-ui.js',
  'src/games/common.js',
  'src/games/countpop.js',
  'src/games/feedx.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, event.request.mode === 'navigate' ? { ignoreSearch: true } : undefined)
      .then((hit) => hit || fetch(event.request))
  );
});
