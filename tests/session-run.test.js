import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { runSession, planSession, needsRefresh } from '../src/session.js';
import { loadState, saveState } from '../src/state.js';
import { installFakeDom, makeContainer } from './helpers/fake-dom.js';

const fakeStorage = (init) => {
  const m = new Map(init ? Object.entries(init) : []);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

let restore;
beforeEach(() => { restore = installFakeDom(); });
afterEach(() => { restore(); });

const NOW = new Date(2026, 11, 30, 10, 0);
const DATE = '2026-12-30';

function makeGames(calls, { failOn = -1, stars = 2 } = {}) {
  const make = (key) => ({
    key,
    play(container, level, onDone) {
      const index = calls.length;
      calls.push(key);
      if (index === failOn) throw new Error('interrupted');
      queueMicrotask(() => onDone({ correct: stars, total: 3, stars }));
      return { stop() { return { correct: 0, total: 0, stars: 0 }; } };
    },
  });
  return { countpop: make('count'), feedx: make('feed') };
}

function run(container, storage, now, options) {
  return new Promise((resolve) => {
    runSession(container, storage, now, { calmMs: 0, levelUpMs: 0, onDone: resolve, ...options });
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
  assert.deepEqual(calls.slice(2), plan.slice(1).map((id) => (id === 'countpop' ? 'count' : 'feed')));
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
  assert.equal(container.textContent, 'See you tomorrow!');
});

test('needsRefresh is true only when the date changed and no session is running', () => {
  const next = new Date(2026, 11, 31, 8, 0);
  assert.equal(needsRefresh(DATE, NOW, false), false);
  assert.equal(needsRefresh(DATE, next, false), true);
  assert.equal(needsRefresh(DATE, next, true), false);
});
