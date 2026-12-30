import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planSession, isLocked, isoDateLocal, nextDifficulty } from '../src/session.js';

const IDS = ['countpop', 'feedx'];

test('planSession returns 3 valid ids, never one id for all three', () => {
  for (let sessions = 0; sessions < 10; sessions += 1) {
    const plan = planSession({ sessions });
    assert.equal(plan.length, 3);
    plan.forEach((id) => assert.ok(IDS.includes(id)));
    assert.notEqual(new Set(plan).size, 1);
    assert.ok(!(plan[0] === plan[1] && plan[1] === plan[2]));
  }
});

test('planSession and isLocked never throw on empty or broken state', () => {
  for (const s of [{}, null, undefined, { sessions: 'x' }, { sessions: -3 }, { sessions: NaN }]) {
    assert.equal(planSession(s).length, 3);
    assert.equal(isLocked(s, '2026-12-30'), false);
  }
});

test('isLocked is true only when lastSessionDate equals today', () => {
  assert.equal(isLocked({ lastSessionDate: '2026-12-30' }, '2026-12-30'), true);
  assert.equal(isLocked({ lastSessionDate: '2026-12-29' }, '2026-12-30'), false);
  assert.equal(isLocked({ lastSessionDate: null }, '2026-12-30'), false);
  assert.equal(isLocked({}, '2026-12-30'), false);
});

test('isoDateLocal uses local calendar date, not UTC', () => {
  assert.equal(isoDateLocal(new Date(2026, 11, 30, 23, 59)), '2026-12-30');
  assert.equal(isoDateLocal(new Date(2026, 0, 5, 0, 1)), '2026-01-05');
});

test('nextDifficulty raises on a perfect run, lowers on half or less, clamps 1..10', () => {
  assert.equal(nextDifficulty(3, 6, 6), 4);
  assert.equal(nextDifficulty(3, 3, 6), 2);
  assert.equal(nextDifficulty(3, 4, 6), 3);
  assert.equal(nextDifficulty(10, 6, 6), 10);
  assert.equal(nextDifficulty(1, 0, 6), 1);
  assert.equal(nextDifficulty(undefined, 6, 6), 2);
});
