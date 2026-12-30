import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRound, maxValue, minDiff, sameAllowed } from '../src/games/more-less.js';

const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('every round keeps both towers within 1..max and the answer matches the question', () => {
  const rng = seeded(5);
  for (let level = 1; level <= 10; level += 1) {
    for (let i = 0; i < 300; i += 1) {
      const r = makeRound(level, rng, i);
      assert.ok(r.a >= 1 && r.a <= maxValue(level) && r.b >= 1 && r.b <= maxValue(level), `level ${level} ${r.a} ${r.b}`);
      assert.equal(r.ask, i % 2 === 0 ? 'more' : 'fewer');
      if (r.a === r.b) assert.equal(r.answer, 'same');
      else if (r.ask === 'more') assert.equal(r.answer, r.a > r.b ? 'left' : 'right');
      else assert.equal(r.answer, r.a < r.b ? 'left' : 'right');
    }
  }
});

test('the difference never drops below the level minimum, and level 1 differs by at least 3', () => {
  const rng = seeded(9);
  assert.ok(minDiff(1) >= 3);
  for (let level = 1; level <= 10; level += 1) {
    for (let i = 0; i < 300; i += 1) {
      const { a, b } = makeRound(level, rng, i);
      if (a !== b) assert.ok(Math.abs(a - b) >= minDiff(level), `level ${level} ${a} ${b}`);
    }
    if (level > 1) assert.ok(minDiff(level) <= minDiff(level - 1));
  }
});

test('equal towers (and the Same button) appear only from level 8', () => {
  const rng = seeded(21);
  for (let level = 1; level <= 10; level += 1) {
    assert.equal(sameAllowed(level), level >= 8);
    let equal = 0;
    for (let i = 0; i < 1000; i += 1) {
      const { a, b } = makeRound(level, rng, i);
      if (a === b) equal += 1;
    }
    if (level < 8) assert.equal(equal, 0, `level ${level}`);
    else assert.ok(equal > 0, `level ${level}`);
  }
});

test('level 10 reaches towers of ten and the range never shrinks', () => {
  const rng = seeded(3);
  assert.equal(maxValue(10), 10);
  for (let level = 2; level <= 10; level += 1) assert.ok(maxValue(level) >= maxValue(level - 1));
  let top = 0;
  for (let i = 0; i < 500; i += 1) top = Math.max(top, makeRound(10, rng, i).a);
  assert.equal(top, 10);
});
