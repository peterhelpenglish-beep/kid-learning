import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { runSession, planSession, needsRefresh, isLockedToday, WORLD_GAMES } from '../src/session.js';
import { setUnlockAll } from '../src/config.js';
import { loadState, saveState } from '../src/state.js';
import { installFakeDom, makeContainer, findAll } from './helpers/fake-dom.js';

const fakeStorage = (init) => {
  const m = new Map(init ? Object.entries(init) : []);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

let restore;
beforeEach(() => { restore = installFakeDom(); setUnlockAll(false); });
afterEach(() => { restore(); setUnlockAll(true); });

const NOW = new Date(2026, 11, 30, 10, 0);
const DATE = '2026-12-30';

function makeGames(calls, { failOn = -1, stars = 2 } = {}) {
  const keys = {
    countpop:'count',feedx:'feed',memory:'count',shapes:'feed',colours:'count',
    letters:'count',firstSounds:'feed',patterns:'count',wordBuilder:'feed',traceShapes:'count',traceGlyphs:'count',takeAway:'feed',moreLess:'count',numberTrain:'count',wordProblem:'feed',
  };
  return Object.fromEntries(Object.entries(keys).map(([id,key]) => [id, {
    key,
    play(container,level,onDone) {
      const index=calls.length;calls.push(id);
      if(index===failOn)throw new Error('interrupted');
      queueMicrotask(()=>onDone({correct:stars,total:3,stars}));
      return{stop(){return{correct:0,total:0,stars:0}}};
    },
  }]));
}

function run(container, storage, now, options) {
  return new Promise((resolve) => {
    runSession(container, storage, now, { calmMs: 0, levelUpMs: 0, danceBreakMs: 0, onDone: resolve, ...options });
  });
}

test('an interrupted session resumes at the next activity without re-awarding stars', async () => {
  const storage = fakeStorage();
  const calls = [];
  await run(makeContainer(), storage, NOW, { games: makeGames(calls, { failOn: 1 }) });
  let state = loadState(storage);
  assert.equal(state.stars, 2);
  assert.deepEqual(state.todayProgress, { date: DATE, done: 1 });
  assert.equal(state.lastSessionDate, null);

  await run(makeContainer(), storage, NOW, { games: makeGames(calls) });
  state = loadState(storage);
  assert.equal(calls.length, 4);
  assert.equal(state.stars, 6);
  assert.equal(state.sessions, 1);
  assert.equal(state.lastSessionDate, DATE);
  assert.equal(state.todayProgress, null);
  const plan = planSession({ sessions: 0 });
  assert.deepEqual(calls.slice(2), plan.slice(1));
});

test('resume with done = 2 plays only the last activity', async () => {
  const storage = fakeStorage();
  saveState(storage, { ...loadState(storage), stars: 4, todayProgress: { date: DATE, done: 2 } });
  const calls = [];
  await run(makeContainer(), storage, NOW, { games: makeGames(calls) });
  assert.equal(calls.length, 1);
  assert.equal(loadState(storage).stars, 6);
});

test('a marker from another day is ignored and the session starts over', async () => {
  const storage = fakeStorage();
  saveState(storage, { ...loadState(storage), todayProgress: { date: '2026-12-29', done: 2 } });
  const calls = [];
  await run(makeContainer(), storage, NOW, { games: makeGames(calls) });
  assert.equal(calls.length, 3);
  assert.equal(loadState(storage).todayProgress, null);
});

test('the watchdog stops a stuck activity, counts what was earned and moves on', async () => {
  const storage = fakeStorage();
  const calls = [];
  let stops = 0;
  let lateDone = null;
  const games = makeGames(calls);
  const normal = games.countpop.play;
  games.countpop.play = (container, level, onDone) => {
    if (calls.length > 0) return normal(container, level, onDone);
    calls.push('count');
    lateDone = onDone;
    return { stop() { stops += 1; return { correct: 1, total: 2, stars: 1 }; } };
  };
  await run(makeContainer(), storage, NOW, { games, watchdogMs: 20 });
  assert.equal(stops, 1);
  assert.equal(calls.length, 3);
  assert.equal(loadState(storage).stars, 1 + 2 + 2);
  lateDone({ correct: 6, total: 6, stars: 6 });
  assert.equal(loadState(storage).stars, 5);
});

test('a failing lock screen never leaves the container blank', async () => {
  restore();
  restore = () => {};
  const container = { innerHTML: '', append() {} };
  await run(container, fakeStorage(), NOW, { games: makeGames([]) });
  assert.equal(container.textContent, 'See you soon, explorer!');
});

test('needsRefresh is true only when the date changed and no session is running', () => {
  const next = new Date(2026, 11, 31, 8, 0);
  assert.equal(needsRefresh(DATE, NOW, false), false);
  assert.equal(needsRefresh(DATE, next, false), true);
  assert.equal(needsRefresh(DATE, next, true), false);
});

const perfect = { correct: 6, total: 6, stars: 6 };

function scripted(results, levels = [], armors = []) {
  let i=0;
  const keys={countpop:'count',feedx:'feed',memory:'count',shapes:'feed',colours:'count',
    letters:'count',firstSounds:'feed',patterns:'count',wordBuilder:'feed',traceShapes:'count',traceGlyphs:'count'};
  return Object.fromEntries(Object.entries(keys).map(([id,key])=>[id,{
    key,
    play(container,level,onDone,armor){
      levels.push([key,level]);armors.push(armor);
      const r=results[i]||perfect;i++;
      queueMicrotask(()=>onDone(r));
      return{stop(){return{correct:0,total:0,stars:0}}};
    },
  }]));
}

test('Count & Pop level rises only on every 2nd completed play', async () => {
  const storage = fakeStorage();
  const levels = [];
  await run(makeContainer(), storage, NOW, { games: scripted([], levels) });
  const state = loadState(storage);
  // Session 0 plays Count & Pop, Feed Dino and Memory; only the first two adapt the levels.
  assert.deepEqual(levels.filter(([k]) => k === 'count').map(([, l]) => l), [1, 1]);
  assert.equal(state.countPlays, 1);
  assert.equal(state.difficulty.count, 1);
  assert.equal(state.difficulty.feed, 2);
});

test('the newer games never change the count or feed levels, however the child does', async () => {
  const storage = fakeStorage();
  saveState(storage, { ...loadState(storage), sessions: 30, difficulty: { count: 4, feed: 4 }, countPlays: 3 });
  const levels = [];
  const retries = { correct: 0, total: 6, stars: 6 };
  await run(makeContainer(), storage, NOW, { games: scripted([retries, retries, retries], levels) });
  const state = loadState(storage);
  assert.deepEqual(planSession({ sessions: 30 }), ['letters', 'firstSounds', 'shapes']);
  assert.deepEqual(state.difficulty, { count: 4, feed: 4 });
  assert.equal(state.countPlays, 3);
  assert.equal(state.stars, 18);
  const perfectRun = [perfect, perfect, perfect];
  saveState(storage, { ...state, lastSessionDate: null, sessions: 30 });
  await run(makeContainer(), storage, NOW, { games: scripted(perfectRun) });
  assert.deepEqual(loadState(storage).difficulty, { count: 4, feed: 4 });
});

test('a single perfect Count & Pop play does not raise, the next one does', async () => {
  const storage = fakeStorage();
  await run(makeContainer(), storage, NOW, { games: scripted([]) });
  saveState(storage, { ...loadState(storage), lastSessionDate: null, sessions: 0 });
  const levels = [];
  // Run one activity only to isolate the second Count & Pop play (no level increase on odd play).
  await run(makeContainer(), storage, NOW, { games: scripted([], levels), activities: 1 });
  const state = loadState(storage);
  assert.equal(state.countPlays, 2);
  assert.equal(state.difficulty.count, 2);
  saveState(storage, { ...state, lastSessionDate: null, sessions: 0 });
  await run(makeContainer(), storage, NOW, { games: scripted([]), activities: 1 });
  assert.equal(loadState(storage).countPlays, 3);
  assert.equal(loadState(storage).difficulty.count, 2);
  saveState(storage, { ...loadState(storage), lastSessionDate: null, sessions: 0 });
  await run(makeContainer(), storage, NOW, { games: scripted([]), activities: 1 });
  assert.equal(loadState(storage).countPlays, 4);
  assert.equal(loadState(storage).difficulty.count, 3);
});

test('a weak Count & Pop play can still lower the level and counts as a play', async () => {
  const storage = fakeStorage();
  saveState(storage, { ...loadState(storage), difficulty: { count: 4, feed: 4 } });
  const weak = { correct: 1, total: 6, stars: 6 };
  await run(makeContainer(), storage, NOW, { games: scripted([weak, perfect, weak]) });
  const state = loadState(storage);
  assert.equal(state.difficulty.count, 3);
  assert.equal(state.countPlays, 1);
});

test('a partial watchdog result never raises or lowers difficulty and is not counted as a play', async () => {
  const storage = fakeStorage();
  saveState(storage, { ...loadState(storage), difficulty: { count: 4, feed: 4 }, countPlays: 1 });
  const calls = [];
  const games = makeGames(calls);
  const normal = games.countpop.play;
  let first = true;
  games.countpop.play = (container, level, onDone, armor) => {
    if (!first) return normal(container, level, onDone, armor);
    first = false;
    calls.push('count');
    return { stop() { return { correct: 6, total: 6, stars: 6 }; } };
  };
  await run(makeContainer(), storage, NOW, { games, watchdogMs: 20 });
  const state = loadState(storage);
  assert.equal(state.countPlays, 1);
  assert.equal(state.difficulty.count, 4);
  const calls2 = [];
  saveState(storage, { ...state, lastSessionDate: null, sessions: 1, difficulty: { count: 4, feed: 4 }, countPlays: 0 });
  const g2 = makeGames(calls2);
  g2.feedx.play = () => { calls2.push('feed'); return { stop() { return { correct: 0, total: 6, stars: 0 }; } }; };
  await run(makeContainer(), storage, NOW, { games: g2, watchdogMs: 20 });
  assert.equal(loadState(storage).difficulty.feed, 4);
});

test('games receive the earned armor as 4th argument', async () => {
  const storage = fakeStorage();
  saveState(storage, { ...loadState(storage), xp: 35 });
  const armors = [];
  await run(makeContainer(), storage, NOW, { games: scripted([], [], armors) });
  assert.deepEqual(armors, ['gold', 'gold', 'gold']);
});

test('a fresh child plays in the training armor', async () => {
  const armors = [];
  await run(makeContainer(), fakeStorage(), NOW, { games: scripted([], [], armors) });
  assert.deepEqual(armors, ['training', 'training', 'training']);
});

test('the level-up screen lasts 1800 ms by default', async () => {
  const mod = await import('../src/session.js');
  assert.equal(mod.LEVEL_UP_MS, 1800);
});

test('the locked screen passes onChange to the parent form so redo re-renders', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const storage = fakeStorage();
    saveState(storage, { ...loadState(storage), sessions: 1, lastSessionDate: DATE });
    const container = makeContainer();
    let changes = 0;
    runSession(container, storage, NOW, { onChange: () => { changes += 1; } });
    findAll(container, 'robot-big')[0].fire('pointerdown');
    mock.timers.tick(3000);
    const sum = findAll(container, 'pf-question')[0].textContent.match(/\d+/g).map(Number).reduce((a, b) => a + b, 0);
    findAll(container, 'pf-answer')[0].value = String(sum);
    findAll(container, 'pf-ok')[0].fire('click');
    findAll(container, 'pf-redo')[0].fire('click');
    assert.equal(changes, 1);
  } finally {
    mock.timers.reset();
  }
});

test('unlock-all mode lets a finished day be played again and returns home instead of the lock screen', async () => {
  setUnlockAll(true);
  const storage = fakeStorage();
  const calls = [];
  let changed = 0;
  await run(makeContainer(), storage, NOW, { games: makeGames(calls), onChange: () => { changed += 1; } });
  assert.equal(loadState(storage).lastSessionDate, DATE);
  assert.equal(isLockedToday(storage, NOW), false);
  assert.equal(changed, 1);
  const container = makeContainer();
  await run(container, storage, NOW, { games: makeGames(calls), onChange: () => { changed += 1; } });
  assert.equal(calls.length, 6);
  assert.equal(loadState(storage).sessions, 2);
  assert.equal(findAll(container, 'locked').length, 0);
});

test('without unlock-all a finished day stays locked', async () => {
  const storage = fakeStorage();
  const calls = [];
  await run(makeContainer(), storage, NOW, { games: makeGames(calls) });
  assert.equal(isLockedToday(storage, NOW), true);
  const container = makeContainer();
  runSession(container, storage, NOW, { games: makeGames(calls) });
  assert.equal(calls.length, 3);
  assert.equal(findAll(container, 'locked').length, 1);
});

test('a chosen world plays that world even when it is not the current one', async () => {
  setUnlockAll(true);
  [0, 1, 2, 3].forEach((world) => {
    const plan = planSession({ sessions: 0 }, world);
    assert.equal(plan.length, 3);
    plan.forEach((id) => assert.ok(WORLD_GAMES[world].includes(id), `${id} in world ${world}`));
  });
  assert.deepEqual(planSession({ sessions: 0 }, undefined), planSession({ sessions: 0 }));
  const storage = fakeStorage();
  const calls = [];
  await run(makeContainer(), storage, NOW, { games: makeGames(calls), world: 3, onChange() {} });
  assert.deepEqual(calls, planSession({ sessions: 0 }, 3));
});
