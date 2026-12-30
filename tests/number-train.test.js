import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRound, maxNumber, gapSize, numeralHint } from '../src/games/number-train.js';

const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('trains have 5-6 cars counting by one, inside 1..max, with a valid gap in the middle', () => {
  const rng = seeded(13);
  for (let level = 1; level <= 10; level += 1) {
    for (let i = 0; i < 300; i += 1) {
      const { cars, missing, dir } = makeRound(level, rng);
      assert.ok(cars.length >= 5 && cars.length <= 6, `level ${level} length ${cars.length}`);
      const step = dir === 'down' ? -1 : 1;
      cars.forEach((n, k) => {
        assert.ok(n >= 1 && n <= maxNumber(level), `level ${level} car ${n}`);
        if (k > 0) assert.equal(n, cars[k - 1] + step);
      });
      assert.ok(missing.length >= 1 && missing.length <= 2);
      assert.ok(missing.length <= gapSize(level));
      missing.forEach((m, k) => {
        assert.ok(m >= 1 && m <= cars.length - 2, `gap at ${m} of ${cars.length}`);
        if (k > 0) assert.equal(m, missing[k - 1] + 1);
      });
    }
  }
});

test('counting down starts at level 7; levels 1-3 have one gap and show the numeral', () => {
  const rng = seeded(17);
  for (let level = 1; level <= 10; level += 1) {
    let down = 0;
    let two = 0;
    for (let i = 0; i < 400; i += 1) {
      const { dir, missing } = makeRound(level, rng);
      if (dir === 'down') down += 1;
      if (missing.length === 2) two += 1;
    }
    if (level < 7) assert.equal(down, 0, `level ${level}`);
    else assert.ok(down > 0, `level ${level}`);
    if (level <= 3) assert.equal(two, 0);
    assert.equal(numeralHint(level), level <= 3);
  }
  assert.equal(gapSize(3), 1);
  assert.equal(gapSize(9), 2);
});

test('the range grows to ten, and level 10 reaches twelve', () => {
  const rng = seeded(2);
  for (let level = 2; level <= 10; level += 1) assert.ok(maxNumber(level) >= maxNumber(level - 1));
  assert.equal(maxNumber(9), 10);
  assert.equal(maxNumber(10), 12);
  let top = 0;
  for (let i = 0; i < 2000; i += 1) top = Math.max(top, ...makeRound(10, rng).cars);
  assert.equal(top, 12);
});

test('a round never needs more than about twelve block taps, even at level 10', () => {
  const rng = seeded(23);
  for (let i = 0; i < 2000; i += 1) {
    const { cars, missing } = makeRound(10, rng);
    const taps = missing.reduce((sum, index) => sum + cars[index], 0);
    assert.ok(taps <= 12, `level 10 needs ${taps} taps`);
  }
  assert.equal(gapSize(10), 1);
});
