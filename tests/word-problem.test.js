import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRound, maxTotal, noun, ITEMS } from '../src/games/word-problem.js';

const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('add stories only before level 4, subtract only at 4-5, both from level 6', () => {
  const rng = seeded(3);
  for (let level = 1; level <= 10; level += 1) {
    const kinds = new Set(Array.from({ length: 300 }, () => makeRound(level, rng).kind));
    if (level <= 3) assert.deepEqual([...kinds], ['add']);
    else if (level <= 5) assert.deepEqual([...kinds], ['sub']);
    else assert.deepEqual([...kinds].sort(), ['add', 'sub']);
  }
});

test('answers are correct, positive, and every number stays within the level bound and ten', () => {
  const rng = seeded(8);
  for (let level = 1; level <= 10; level += 1) {
    for (let i = 0; i < 300; i += 1) {
      const { kind, a, b, answer } = makeRound(level, rng);
      assert.ok(a >= 1 && b >= 1, `level ${level} ${a} ${b}`);
      assert.ok(maxTotal(level) <= 10 && a <= maxTotal(level), `level ${level} a ${a}`);
      if (kind === 'add') {
        assert.equal(answer, a + b);
        assert.ok(answer <= maxTotal(level), `level ${level} total ${answer}`);
      } else {
        assert.equal(answer, a - b);
        assert.ok(answer >= 1 && b <= a - 1, `level ${level} ${a} - ${b}`);
      }
    }
  }
  assert.equal(maxTotal(10), 10);
  for (let level = 2; level <= 10; level += 1) assert.ok(maxTotal(level) >= maxTotal(level - 1));
});

test('three distinct answer tokens within 1..10 always include the answer, in ascending order', () => {
  const rng = seeded(17);
  for (let level = 1; level <= 10; level += 1) {
    for (let i = 0; i < 300; i += 1) {
      const { options, answer } = makeRound(level, rng);
      assert.equal(options.length, 3);
      assert.equal(new Set(options).size, 3);
      assert.ok(options.includes(answer));
      options.forEach((o) => assert.ok(o >= 1 && o <= 10, `option ${o}`));
      assert.deepEqual(options, [...options].sort((x, y) => x - y));
    }
  }
});

test('sentences use the singular for 1 and the plural otherwise', () => {
  const rng = seeded(23);
  const apple = ITEMS.find((i) => i.one === 'apple');
  assert.equal(`1 ${noun(1, apple)}`, '1 apple');
  assert.equal(`2 ${noun(2, apple)}`, '2 apples');
  const words = new Map(ITEMS.flatMap((i) => [[i.one, [i, 'one']], [i.many, [i, 'many']]]));
  for (let level = 1; level <= 10; level += 1) {
    for (let i = 0; i < 300; i += 1) {
      const r = makeRound(level, rng);
      [r.story, r.question, r.result].forEach((text) => {
        assert.ok(!/-\d/.test(text) && !/NaN|undefined/.test(text), text);
        for (const [, count, word] of text.matchAll(/\b(\d+) ([a-z]+)/g)) {
          const hit = words.get(word);
          if (!hit) continue;
          assert.equal(hit[1], Number(count) === 1 ? 'one' : 'many', `"${count} ${word}" in: ${text}`);
        }
      });
      assert.ok(r.story.includes(`${r.a} ${noun(r.a, r.item)}`), r.story);
      assert.ok(r.story.includes(`${r.b} ${noun(r.b, r.item)}`), r.story);
      assert.ok(r.result.includes(String(r.answer)));
    }
  }
});
