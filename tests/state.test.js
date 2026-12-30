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
