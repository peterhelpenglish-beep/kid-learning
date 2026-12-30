import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as memory from '../src/games/memory.js';
import * as shapes from '../src/games/shapes.js';
import * as colours from '../src/games/colours.js';
import * as letters from '../src/games/letters.js';
import * as firstSounds from '../src/games/first-sounds.js';
import * as patterns from '../src/games/patterns.js';
import * as wordBuilder from '../src/games/word-builder.js';
import * as traceShapes from '../src/games/trace-shapes.js';

function seeded(seed) {
 let s=seed>>>0;
 return ()=>{s=(s+0x6d2b79f5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};
}
const LEVELS=[1,2,3,4,5,6,7,8,9,10];

test('all new mini-game modules are importable without a document',()=>{
 [memory,shapes,colours,letters,firstSounds,patterns,wordBuilder,traceShapes].forEach(m=>assert.equal(typeof m.play,'function'));
});

test('memory board contains unique card ids and exactly two cards per pair',()=>{
 LEVELS.forEach(level=>{
  const cards=memory.makeCards(level,seeded(level));
  assert.equal(cards.length%2,0);
  assert.equal(new Set(cards.map(c=>c.id)).size,cards.length);
  const pairs=new Map();
  cards.forEach(c=>pairs.set(c.pair,(pairs.get(c.pair)||0)+1));
  assert.ok([...pairs.values()].every(n=>n===2));
 });
});

test('Shape Hunt always includes at least one target and only displayed shapes',()=>{
 LEVELS.forEach(level=>{
  const r=shapes.makeRound(level,seeded(level+10));
  assert.ok(r.targetCount>=1);
  assert.equal(r.targetCount,r.pieces.filter(p=>p.shape===r.target.shape).length);
  r.pieces.forEach(p=>assert.ok(r.groups.some(g=>g.shape===p.shape)));
 });
});

test('Shape Hunt always includes a piece that is not the target, even when the dice only pick the target',()=>{
 LEVELS.forEach(level=>{
  [()=>0,()=>0.999,seeded(level)].forEach(rng=>{
   const r=shapes.makeRound(level,rng);
   assert.ok(r.pieces.some(p=>p.shape!==r.target.shape),`level ${level}`);
   assert.ok(r.targetCount>=1);
  });
 });
});

test('Colour Quest always includes a target piece',()=>{
 LEVELS.forEach(level=>{
  const r=colours.makeRound(level,seeded(level+20));
  assert.ok(r.targetCount>=1);
  assert.equal(r.targetCount,r.pieces.filter(p=>p.name===r.target.name).length);
  assert.ok(r.choices.some(c=>c.name===r.target.name));
 });
});

test('letter choices are unique and always include the displayed answer',()=>{
 LEVELS.forEach(level=>{
  const r=letters.makeRound(level,seeded(level+30));
  assert.ok(r.options.includes(r.target));
  assert.equal(new Set(r.options).size,r.options.length);
  assert.ok(r.options.length>=2);
 });
});

const ALPHABET=[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const LETTER_WORDS={A:'Apple',B:'Ball',C:'Cat',D:'Dog',E:'Egg',F:'Fish',G:'Goat',H:'Hat',I:'Ice',J:'Jam',K:'Kite',L:'Lion',M:'Moon',N:'Nest',O:'Orange',P:'Pig',Q:'Queen',R:'Rain',S:'Sun',T:'Tree',U:'Umbrella',V:'Van',W:'Water',X:'Xylophone',Y:'Yellow',Z:'Zebra'};
const upperOf=r=>r.target.toUpperCase();
function targetsAt(mod,level){
 const seen=new Set();
 for(let seed=1;seed<=400;seed++){const r=mod.makeRound(level,seeded(seed*31+level));seen.add(mod===letters?upperOf(r):r.item[2])}
 return seen;
}

test('letters pool grows with level: A-F early, A-M mid, all 26 at level 10',()=>{
 const early=targetsAt(letters,2),mid=targetsAt(letters,5),all=targetsAt(letters,10);
 assert.ok([...early].every(l=>l<='F'));
 assert.ok([...mid].every(l=>l<='M'));
 assert.ok([...mid].some(l=>l>'F'));
 assert.deepEqual([...all].sort(),ALPHABET);
});

test('every letter has its word and rounds report it',()=>{
 for(let seed=1;seed<=300;seed++){
  const r=letters.makeRound(10,seeded(seed));
  assert.equal(r.word,LETTER_WORDS[upperOf(r)]);
 }
});

test('case rounds start at level 6 and ask for the other case of the shown letter',()=>{
 for(let level=1;level<=5;level++)for(let seed=1;seed<=60;seed++){
  const r=letters.makeRound(level,seeded(seed+level*100));
  assert.equal(r.target,r.target.toUpperCase());
  assert.equal(r.shown,r.target);
 }
 let upToLow=0,lowToUp=0;
 for(let level=6;level<=10;level++)for(let seed=1;seed<=200;seed++){
  const r=letters.makeRound(level,seeded(seed+level*1000));
  if(r.shown===r.target)continue;
  assert.equal(r.shown.toLowerCase(),r.target.toLowerCase());
  assert.ok(r.options.includes(r.target));
  const wantLower=r.shown===r.shown.toUpperCase();
  if(wantLower)upToLow++;else lowToUp++;
  r.options.forEach(o=>assert.equal(o===o.toLowerCase(),wantLower));
 }
 assert.ok(upToLow>0&&lowToUp>0);
});

test('b/d/p/q are never offered together before level 9',()=>{
 const confusable=o=>'bdpq'.includes(o.toLowerCase());
 let together=false;
 for(let level=1;level<=10;level++)for(let seed=1;seed<=300;seed++){
  const r=letters.makeRound(level,seeded(seed*7+level));
  assert.equal(new Set(r.options).size,r.options.length);
  assert.ok(r.options.includes(r.target));
  if(r.options.filter(confusable).length>1){assert.ok(level>=9);together=true}
 }
 assert.ok(together);
});

test('first sounds cover A-Z with a picture each and grow with level',()=>{
 const all=targetsAt(firstSounds,10);
 assert.deepEqual([...all].sort(),ALPHABET);
 assert.ok([...targetsAt(firstSounds,2)].every(l=>l<='F'));
 for(let seed=1;seed<=300;seed++){
  const r=firstSounds.makeRound(10,seeded(seed));
  assert.equal(r.item[3]==='ends'?r.item[1].slice(-1).toUpperCase():r.item[1][0].toUpperCase(),r.item[2]);
  assert.ok(r.options.includes(r.item[2]));
  assert.equal(new Set(r.options).size,r.options.length);
 }
});

test('first-sound choices include the correct initial letter',()=>{
 LEVELS.forEach(level=>{
  const r=firstSounds.makeRound(level,seeded(level+40));
  assert.ok(r.options.includes(r.item[2]));
  assert.equal(new Set(r.options).size,r.options.length);
 });
});

test('pattern options are unique and contain the missing next symbol',()=>{
 LEVELS.forEach(level=>{
  for(let seed=1;seed<=30;seed++){
   const r=patterns.makeRound(level,seeded(seed*level));
   assert.ok(r.options.includes(r.next));
   assert.equal(new Set(r.options).size,3);
   assert.ok(r.sequence.length===4||r.sequence.length===5);
  }
 });
});

test('word-builder tiles preserve the word including repeated letters',()=>{
 LEVELS.forEach(level=>{
  const r=wordBuilder.makeRound(level,seeded(level+50));
  const expected=[...r.item.word].sort().join('');
  const actual=r.shuffled.map(x=>x.letter).sort().join('');
  assert.equal(actual,expected);
  assert.equal(new Set(r.shuffled.map(x=>x.id)).size,r.shuffled.length);
 });
});

test('word-builder uses only three-letter words',()=>{
 const words=new Set();
 LEVELS.forEach(level=>{for(let seed=1;seed<=40;seed++){const r=wordBuilder.makeRound(level,seeded(seed*level));assert.equal(r.item.word.length,3);assert.match(r.item.word,/^[A-Z]{3}$/);words.add(r.item.word)}});
 assert.ok(words.size>=10);
});

test('trace shapes generate usable closed guide paths',()=>{
 for(const shape of ['circle','square','triangle','star']){
  const path=traceShapes.makePath(shape,36);
  assert.equal(path.length,36);
  path.forEach(([x,y])=>{assert.ok(x>=0&&x<=100);assert.ok(y>=0&&y<=100)});
 }
});
test('trace progress advances only when a finger point reaches the next guide dots',()=>{
 const path=traceShapes.makePath('square',20);
 const unchanged=traceShapes.getTraceProgress(path,0,0,0,3);
 assert.equal(unchanged,0);
 const advanced=traceShapes.getTraceProgress(path,0,path[0][0],path[0][1],3);
 assert.equal(advanced,1);
});

test('pressing resumes at the glowing dot and restarts at the start dot only from zero',()=>{
 const path=traceShapes.makePath('square',36);
 assert.equal(traceShapes.pressProgress(path,0,path[0][0],path[0][1]),1);
 assert.equal(traceShapes.pressProgress(path,0,path[18][0],path[18][1]),-1);
 assert.equal(traceShapes.pressProgress(path,12,path[12][0],path[12][1]),12);
 assert.equal(traceShapes.pressProgress(path,12,path[0][0],path[0][1]),-1);
 assert.equal(traceShapes.pressProgress(path,35,path[35][0],path[35][1]),35);
});
