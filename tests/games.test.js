import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as countpop from '../src/games/countpop.js';
import * as feedx from '../src/games/feedx.js';

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

test('importing the game modules in Node does not need a document', () => {
  assert.equal(typeof countpop.play, 'function');
  assert.equal(typeof feedx.play, 'function');
});

test('Count & Pop makeRound is deterministic for a seeded rng', () => {
  LEVELS.forEach((level) => {
    assert.deepEqual(countpop.makeRound(level, seeded(7)), countpop.makeRound(level, seeded(7)));
  });
});

test('Count & Pop target stays inside bounds at levels 1, 5 and 10', () => {
  const caps = { 1: 3, 5: 7, 10: 20 };
  Object.entries(caps).forEach(([level, cap]) => {
    const rng = seeded(Number(level));
    let sawCap = false;
    for (let i = 0; i < 400; i += 1) {
      const r = countpop.makeRound(Number(level), rng);
      assert.ok(Number.isInteger(r.target));
      assert.ok(r.target >= 1 && r.target <= cap, `level ${level} target ${r.target}`);
      if (r.target === cap) sawCap = true;
    }
    assert.ok(sawCap, `level ${level} reaches its cap`);
  });
});

test('Count & Pop targets never exceed 10 up to level 6 and 20 after', () => {
  LEVELS.forEach((level) => {
    const rng = seeded(level + 100);
    for (let i = 0; i < 200; i += 1) {
      const { target } = countpop.makeRound(level, rng);
      assert.ok(target <= (level <= 6 ? 10 : 20));
    }
  });
});

test('Count & Pop alternates build and subitise rounds only from level 5', () => {
  LEVELS.forEach((level) => {
    const rng = seeded(level + 200);
    for (let index = 0; index < 8; index += 1) {
      const r = countpop.makeRound(level, rng, index);
      assert.equal(r.mode, level >= 5 && index % 2 === 1 ? 'subitise' : 'build', `level ${level} round ${index}`);
      assert.equal(r.options === undefined, r.mode === 'build');
    }
  });
});

test('Count & Pop subitise rounds stay within ten and offer three distinct numerals including the target', () => {
  LEVELS.filter((level) => level >= 5).forEach((level) => {
    const rng = seeded(level + 300);
    let sawTen = false;
    for (let i = 0; i < 400; i += 1) {
      const r = countpop.makeRound(level, rng, 1);
      assert.ok(r.target >= 1 && r.target <= Math.min(10, countpop.maxTarget(level)));
      assert.equal(r.options.length, 3);
      assert.equal(new Set(r.options).size, 3);
      assert.ok(r.options.includes(r.target));
      assert.ok(r.options.every((o) => Number.isInteger(o) && o >= 1 && o <= 10));
      if (r.target === 10) sawTen = true;
    }
    assert.ok(sawTen || level < 7, `level ${level} subitises up to ten`);
  });
});

test('Feed X makeRound is deterministic for a seeded rng', () => {
  LEVELS.forEach((level) => {
    assert.deepEqual(feedx.makeRound(level, seeded(3)), feedx.makeRound(level, seeded(3)));
  });
});

test('Feed X rounds always satisfy a + b === answer and answer <= 10', () => {
  LEVELS.forEach((level) => {
    const rng = seeded(level * 31);
    for (let i = 0; i < 300; i += 1) {
      const r = feedx.makeRound(level, rng);
      assert.equal(r.a + r.b, r.answer);
      assert.ok(r.answer <= 10 && r.answer >= 1);
      assert.ok(r.a >= 1 && r.b >= 0);
    }
  });
});

test('Feed X level 1 has b = 0 and higher levels use b > 0', () => {
  const rng = seeded(11);
  for (let i = 0; i < 200; i += 1) assert.equal(feedx.makeRound(1, rng).b, 0);
  let sawB = false;
  for (let i = 0; i < 200; i += 1) if (feedx.makeRound(6, rng).b > 0) sawB = true;
  assert.ok(sawB);
});

test('Feed X missing-part rounds start at level 5 on odd rounds only, with a known part to start from', () => {
  LEVELS.forEach((level) => {
    const rng = seeded(level + 500);
    for (let index = 0; index < 8; index += 1) {
      for (let i = 0; i < 100; i += 1) {
        const r = feedx.makeRound(level, rng, index);
        const missing = level >= 5 && index % 2 === 1;
        assert.equal(r.mode, missing ? 'missing' : 'join', `level ${level} round ${index}`);
        assert.equal(r.a + r.b, r.answer);
        assert.ok(r.answer <= feedx.maxSum(level) && r.a >= 1 && r.b >= 0);
        assert.equal(r.target, missing ? r.b : r.answer);
        if (missing) assert.ok(r.b >= 1, 'the missing part is at least one');
      }
    }
  });
});

test('Feed X choices contain the answer once, are distinct and within 1..10', () => {
  const rng = seeded(5);
  for (let answer = 1; answer <= 10; answer += 1) {
    for (let i = 0; i < 50; i += 1) {
      const choices = feedx.makeChoices(answer, rng);
      assert.equal(choices.length, 3);
      assert.equal(new Set(choices).size, 3);
      assert.equal(choices.filter((c) => c === answer).length, 1);
      choices.forEach((c) => assert.ok(c >= 1 && c <= 10));
    }
  }
});
