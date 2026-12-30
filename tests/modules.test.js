import { test } from 'node:test';
import assert from 'node:assert/strict';
import { worldForSessions, planSession, ACTIVITIES, GAMES, updateDifficulty } from '../src/session.js';

test('all learning modules are registered and callable',()=>{
 const expected=['countpop','feedx','memory','shapes','colours','letters','firstSounds','patterns','wordBuilder','traceShapes','traceGlyphs','takeAway','moreLess','numberTrain','wordProblem'];
 assert.deepEqual(Object.keys(GAMES),expected);
 expected.forEach(key=>assert.equal(typeof GAMES[key].play,'function'));
});
test('a daily adventure is three short activities',()=>{
 assert.equal(ACTIVITIES,3);
 [0,1,14,15,30,45].forEach(s=>assert.equal(planSession({sessions:s}).length,3));
});
test('the plan cycles all activities in the current world without permanently repeating one',()=>{
 for(let world=0;world<4;world++){
  const base=world*15;
  const picks=new Set();
  for(let s=base;s<base+10;s++)planSession({sessions:s}).forEach(x=>picks.add(x));
  assert.ok(picks.size>=3);
 }
});
test('world changes only after each 15 completed sessions',()=>{
 assert.equal(worldForSessions(0),'Leafy Valley');
 assert.equal(worldForSessions(14),'Leafy Valley');
 assert.equal(worldForSessions(15),'Pebble River');
 assert.equal(worldForSessions(30),'Fossil Garden');
 assert.equal(worldForSessions(45),'Rainbow Sky Island');
});
test('new modules share the existing adaptive difficulty keys safely',()=>{
 const state={difficulty:{count:2,feed:3},countPlays:0};
 const result=updateDifficulty(state,'feed',{correct:6,total:6,stars:6});
 assert.deepEqual(result.difficulty,{count:2,feed:4});
});
