import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRound, maxStart, maxTake } from '../src/games/take-away.js';

const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('every round at every level takes away at least one and leaves at least one', () => {
  const rng = seeded(7);
  for (let level = 1; level <= 10; level += 1) {
    for (let i = 0; i < 300; i += 1) {
      const { n, take, answer } = makeRound(level, rng);
      assert.ok(n >= 2 && n <= maxStart(level), `level ${level} n ${n}`);
      assert.ok(take >= 1 && take <= maxTake(level) && take <= n - 1, `level ${level} take ${take} of ${n}`);
      assert.equal(answer, n - take);
      assert.ok(answer >= 1);
    }
  }
});

test('levels 1-3 stay small and level 10 reaches ten blocks and take away nine', () => {
  const rng = seeded(11);
  for (let level = 1; level <= 3; level += 1) {
    assert.equal(maxStart(level), 5);
    assert.equal(maxTake(level), 2);
  }
  assert.equal(maxStart(10), 10);
  assert.equal(maxTake(10), 9);
  const seen = { n: 0, take: 0 };
  for (let i = 0; i < 2000; i += 1) {
    const { n, take } = makeRound(10, rng);
    seen.n = Math.max(seen.n, n);
    seen.take = Math.max(seen.take, take);
  }
  assert.deepEqual(seen, { n: 10, take: 9 });
});

test('difficulty never shrinks as the level rises', () => {
  for (let level = 2; level <= 10; level += 1) {
    assert.ok(maxStart(level) >= maxStart(level - 1));
    assert.ok(maxTake(level) >= maxTake(level - 1));
  }
});
