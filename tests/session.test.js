import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_GAMES,planSession,isLocked,isoDateLocal,nextDifficulty,GAMES,GAME_INFO,missionFor } from '../src/session.js';

const IDS=Object.keys(GAMES);

test('planSession returns three valid activity ids across the four worlds',()=>{
 for(let sessions=0;sessions<60;sessions++){
  const plan=planSession({sessions});
  assert.equal(plan.length,3);
  plan.forEach(id=>assert.ok(IDS.includes(id),id));
  assert.ok(new Set(plan).size>=2);
 }
});

test('planSession and isLocked never throw on empty, broken, or non-finite state',()=>{
 for(const state of [{},null,undefined,{sessions:'x'},{sessions:-3},{sessions:NaN},{sessions:Infinity},{sessions:-Infinity}]){
  const plan=planSession(state);
  assert.equal(plan.length,3);
  plan.forEach(id=>assert.ok(IDS.includes(id)));
  assert.equal(isLocked(state,'2026-12-30'),false);
 }
});

test('each world has a distinct set of learning activity types',()=>{
 const worlds=[0,15,30,45].map(s=>new Set(planSession({sessions:s})));
 worlds.forEach(set=>assert.ok(set.size>=2));
 assert.equal(planSession({sessions:0})[0],'countpop');
 assert.equal(planSession({sessions:15})[0],'countpop');
 assert.equal(planSession({sessions:30})[0],'letters');
 assert.equal(planSession({sessions:45})[0],'wordBuilder');
});

test('isLocked is true only when lastSessionDate equals today',()=>{
 assert.equal(isLocked({lastSessionDate:'2026-12-30'},'2026-12-30'),true);
 assert.equal(isLocked({lastSessionDate:'2026-12-29'},'2026-12-30'),false);
 assert.equal(isLocked({lastSessionDate:null},'2026-12-30'),false);
 assert.equal(isLocked({},'2026-12-30'),false);
});

test('isoDateLocal uses local calendar date, not UTC',()=>{
 assert.equal(isoDateLocal(new Date(2026,11,30,23,59)),'2026-12-30');
 assert.equal(isoDateLocal(new Date(2026,0,5,0,1)),'2026-01-05');
});

test('nextDifficulty raises on a perfect run, lowers on half or less, clamps 1..10',()=>{
 assert.equal(nextDifficulty(3,6,6),4);
 assert.equal(nextDifficulty(3,3,6),2);
 assert.equal(nextDifficulty(3,4,6),3);
 assert.equal(nextDifficulty(10,6,6),10);
 assert.equal(nextDifficulty(1,0,6),1);
 assert.equal(nextDifficulty(undefined,6,6),2);
});

test('every game has a mission card and the home mission follows today\'s plan',()=>{
 assert.deepEqual(Object.keys(GAME_INFO).sort(),IDS.slice().sort());
 for(const sessions of [0,3,16,31,47]){
  const plan=planSession({sessions});
  assert.deepEqual(missionFor({sessions}),plan.map(id=>GAME_INFO[id]));
 }
 Object.values(GAME_INFO).forEach(g=>{assert.ok(g.icon&&g.name&&g.detail)});
});

test('mission cards describe the reworked games and every game has its own icon',()=>{
 assert.equal(GAME_INFO.countpop.detail,'Build the number');
 assert.equal(GAME_INFO.feedx.detail,'Join and split blocks');
 assert.equal(GAME_INFO.takeAway.icon,'🦖');
 assert.equal(GAME_INFO.feedx.icon,'🍎');
 const icons=Object.values(GAME_INFO).map(g=>g.icon);
 assert.equal(new Set(icons).size,icons.length);
});

test('world pools match the roadmap and every game is reachable once per world, never twice in one session',()=>{
 assert.deepEqual(WORLD_GAMES,[
  ['countpop','feedx','memory','colours','moreLess','numberTrain'],
  ['countpop','feedx','takeAway','numberTrain','letters','firstSounds'],
  ['letters','firstSounds','shapes','patterns','traceGlyphs','traceShapes'],
  ['wordBuilder','wordProblem','letters','takeAway','traceGlyphs','patterns'],
 ]);
 WORLD_GAMES.forEach((pool,world)=>{
  const seen=new Set();
  for(let s=world*15;s<world*15+15;s++){
   const plan=planSession({sessions:s});
   assert.equal(new Set(plan).size,3);
   plan.forEach(id=>{assert.ok(pool.includes(id));seen.add(id)});
  }
  assert.deepEqual([...seen].sort(),[...pool].sort());
 });
 const used=new Set(WORLD_GAMES.flat());
 assert.deepEqual([...used].sort(),Object.keys(GAMES).sort());
});
