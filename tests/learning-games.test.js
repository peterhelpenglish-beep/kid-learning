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
