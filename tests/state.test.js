import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadState, saveState, addStars, completeSession } from '../src/state.js';

const fake = (init) => {
  const m = new Map(init ? Object.entries(init) : []);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

test('empty storage gives zeroed state', () => {
  const s = loadState(fake());
  assert.equal(s.stars, 0);
  assert.equal(s.xp, 0);
  assert.equal(s.streak, 0);
  assert.equal(s.lastSessionDate, null);
});

test('corrupt JSON gives zeroed state', () => {
  const s = loadState(fake({ 'xk.state': '{not json' }));
  assert.equal(s.stars, 0);
});

test('save then load round trips', () => {
  const st = fake();
  saveState(st, addStars(loadState(st), 3));
  assert.equal(loadState(st).stars, 3);
});

test('addStars never goes negative', () => {
  assert.equal(addStars(loadState(fake()), -5).stars, 0);
});

test('completeSession adds xp, session and streak on consecutive days', () => {
  let s = loadState(fake());
  s = completeSession(s, '2026-12-30');
  assert.equal(s.sessions, 1);
  assert.equal(s.xp, 10);
  assert.equal(s.streak, 1);
  s = completeSession(s, '2026-12-31');
  assert.equal(s.streak, 2);
});

test('a gap resets only the streak', () => {
  let s = completeSession(loadState(fake()), '2026-12-30');
  s = addStars(s, 4);
  s = completeSession(s, '2027-01-05');
  assert.equal(s.streak, 1);
  assert.equal(s.stars, 4);
  assert.equal(s.xp, 20);
});

test('garbage numeric fields fall back to defaults', () => {
  const s = loadState(fake({
    'xk.state': JSON.stringify({
      stars: 'many', xp: null, sessions: NaN, streak: {}, lastSessionDate: 5,
      difficulty: { count: 'x', feed: Infinity },
      todayProgress: { date: 3, done: 'x' },
    }),
  }));
  assert.equal(s.stars, 0);
  assert.equal(s.xp, 0);
  assert.equal(s.sessions, 0);
  assert.equal(s.streak, 0);
  assert.equal(s.lastSessionDate, null);
  assert.deepEqual(s.difficulty, { count: 1, feed: 1 });
  assert.equal(s.todayProgress, null);
});

test('valid stored values are kept and non-object JSON gives defaults', () => {
  const st = fake({
    'xk.state': JSON.stringify({
      stars: 7, xp: 20, sessions: 2, streak: 3, lastSessionDate: '2026-12-29',
      difficulty: { count: 4, feed: 2 }, todayProgress: { date: '2026-12-30', done: 1 },
    }),
  });
  const s = loadState(st);
  assert.equal(s.stars, 7);
  assert.equal(s.xp, 20);
  assert.equal(s.lastSessionDate, '2026-12-29');
  assert.deepEqual(s.difficulty, { count: 4, feed: 2 });
  assert.deepEqual(s.todayProgress, { date: '2026-12-30', done: 1 });
  assert.equal(loadState(fake({ 'xk.state': '"text"' })).stars, 0);
  assert.equal(loadState(fake({ 'xk.state': 'null' })).stars, 0);
});

test('countPlays defaults to 0 and is validated on load', () => {
  assert.equal(loadState(fake()).countPlays, 0);
  assert.equal(loadState(fake({ 'xk.state': JSON.stringify({ countPlays: 'x' }) })).countPlays, 0);
  assert.equal(loadState(fake({ 'xk.state': JSON.stringify({ countPlays: -4 }) })).countPlays, 0);
  assert.equal(loadState(fake({ 'xk.state': JSON.stringify({ countPlays: 2.7 }) })).countPlays, 2);
  assert.equal(loadState(fake({ 'xk.state': JSON.stringify({ countPlays: 5 }) })).countPlays, 5);
});

test('placement defaults to null and only a well-formed value survives loading', () => {
  assert.equal(loadState(fake()).placement, null);
  const good = { done: true, mode: 'child', date: '2026-12-30' };
  const load = (placement) => loadState(fake({ 'xk.state': JSON.stringify({ placement }) })).placement;
  assert.deepEqual(load(good), good);
  assert.deepEqual(load({ ...good, mode: 'parent', extra: 1 }), { ...good, mode: 'parent' });
  [{ ...good, done: false }, { ...good, mode: 'robot' }, { ...good, date: 'today' }, 'yes', 7, [], {}].forEach((bad) => {
    assert.equal(load(bad), null);
  });
});
