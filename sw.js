const BUILD = '__BUILD__';
const PREFIX = 'dino-adventurer-';
const CACHE = PREFIX + (BUILD.startsWith('__') ? 'dev' : BUILD);

const FILES = [
 './','index.html','styles.css','styles-m2.css','manifest.webmanifest','icons/icon.svg',
 'assets/character/dino-atlas.webp','assets/character/sprite-manifest.json','assets/character/outfits/outfit-manifest.json',
 'assets/character/outfits/dino-outfit-01-explorer.webp','assets/character/outfits/dino-outfit-02-forest-gardener.webp',
 'assets/character/outfits/dino-outfit-03-river-ranger.webp','assets/character/outfits/dino-outfit-04-fossil-scientist.webp',
 'assets/character/outfits/dino-outfit-05-sky-aviator.webp','assets/character/outfits/dino-outfit-06-rainbow-hero.webp',
 'assets/worlds/leafy-valley.webp','assets/worlds/pebble-river.webp','assets/worlds/fossil-garden.webp',
 'assets/worlds/rainbow-sky-island.webp','assets/worlds/world-manifest.json',
 'assets/voice/dino-greeting-cassidy.mp3','assets/voice/voice-manifest.json',
 'assets/audio/kenney-click2.wav','assets/audio/kenney-rollover1.wav',
 'assets/audio/kenney-pizzicato-jingle.ogg','assets/audio/kenney-hit-jingle.ogg',
 'src/main.js','src/session.js','src/state.js','src/levels.js','src/difficulty.js',
 'src/speech.js','src/robot.js','src/sprite.js','src/outfits.js','src/sync.js','src/config.js','src/parent.js','src/placement.js','src/placement-ui.js',
 'src/games/common.js','src/games/countpop.js','src/games/feedx.js','src/games/memory.js','src/games/shapes.js',
 'src/games/colours.js','src/games/letters.js','src/games/first-sounds.js','src/games/patterns.js',
 'src/games/word-builder.js','src/games/trace-shapes.js','src/games/trace-glyphs.js','src/games/blocks.js','src/games/take-away.js','src/games/more-less.js','src/games/number-train.js','src/games/word-problem.js'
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
// Safari only plays media answered with 206, so cached audio must honour Range requests.
async function partial(response,range){
 const match=/^bytes=(\d+)-(\d*)$/.exec(range);
 if(!match)return response;
 const body=await response.arrayBuffer(),start=Number(match[1]);
 if(start>=body.byteLength)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${body.byteLength}`}});
 const end=match[2]?Math.min(Number(match[2]),body.byteLength-1):body.byteLength-1;
 return new Response(body.slice(start,end+1),{status:206,headers:{
  'Content-Type':response.headers.get('Content-Type')||'','Accept-Ranges':'bytes',
  'Content-Length':String(end-start+1),'Content-Range':`bytes ${start}-${end}/${body.byteLength}`}});
}
self.addEventListener('fetch',(event)=>{
 if(event.request.method!=='GET')return;
 event.respondWith(caches.match(event.request,event.request.mode==='navigate'?{ignoreSearch:true}:undefined).then(hit=>{
  if(!hit)return fetch(event.request);
  const range=event.request.headers.get('range');
  return range?partial(hit,range):hit;
 }));
});
