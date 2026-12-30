const BUILD = '__BUILD__';
const PREFIX = 'dino-adventurer-';
const CACHE = PREFIX + (BUILD.startsWith('__') ? 'dev' : BUILD);

const FILES = [
 './','index.html','styles.css','styles-m2.css','manifest.webmanifest','icons/icon.svg',
 'assets/dino-art.js',
 'assets/audio/kenney-click2.wav','assets/audio/kenney-rollover1.wav',
 'assets/audio/kenney-pizzicato-jingle.ogg','assets/audio/kenney-hit-jingle.ogg','assets/audio/forest-frolic-loop.ogg',
 'src/main.js','src/session.js','src/state.js','src/levels.js','src/difficulty.js',
 'src/speech.js','src/robot.js','src/sync.js','src/config.js','src/parent.js','src/placement.js','src/placement-ui.js',
 'src/games/common.js','src/games/countpop.js','src/games/feedx.js','src/games/memory.js','src/games/shapes.js',
 'src/games/colours.js','src/games/letters.js','src/games/first-sounds.js','src/games/patterns.js',
 'src/games/word-builder.js','src/games/trace-shapes.js'
];

self.addEventListener('install',(event)=>{
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))));
 self.skipWaiting();
});
self.addEventListener('activate',(event)=>{
 event.waitUntil(
  caches.keys()
   .then(keys=>Promise.all(keys.filter(k=>(k.startsWith('dino-adventurer-')||k.startsWith('x-learning-'))&&k!==CACHE).map(k=>caches.delete(k))))
   .then(()=>self.clients.claim())
 );
});
self.addEventListener('fetch',(event)=>{
 if(event.request.method!=='GET')return;
 event.respondWith(caches.match(event.request,event.request.mode==='navigate'?{ignoreSearch:true}:undefined).then(hit=>hit||fetch(event.request)));
});
