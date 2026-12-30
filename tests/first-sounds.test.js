import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import * as firstSounds from '../src/games/first-sounds.js';
import { installFakeDom, findAll, makeContainer } from './helpers/fake-dom.js';

const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const rounds = (fn) => {
  for (let level = 1; level <= 10; level += 1) {
    for (let seed = 1; seed <= 300; seed += 1) fn(firstSounds.makeRound(level, seeded(seed * 100003 + level)));
  }
};

test('G is shown with a goat, not a giraffe', () => {
  const seen = new Set();
  rounds((r) => { if (r.item[2] === 'G') seen.add(`${r.item[0]} ${r.item[1]}`); });
  assert.deepEqual([...seen], ['🐐 Goat']);
});

test('letters that sound alike are never offered together: C with K or Q, and G with J', () => {
  let sawC = false;
  rounds((r) => {
    const has = (l) => r.options.includes(l);
    if (has('C')) { sawC = true; assert.ok(!has('K') && !has('Q'), `C with K/Q in ${r.options}`); }
    if (has('G')) assert.ok(!has('J'), `G with J in ${r.options}`);
    assert.ok(r.options.includes(r.item[2]));
    assert.equal(new Set(r.options).size, r.options.length);
  });
  assert.ok(sawC);
});

test('the Box round never offers B, the letter Box begins with', () => {
  let box = 0;
  rounds((r) => {
    if (r.item[2] !== 'X') return;
    box += 1;
    assert.ok(!r.options.includes('B'), `B offered in ${r.options}`);
  });
  assert.ok(box > 0);
});

let restore;
let spoken;
beforeEach(() => {
  restore = installFakeDom();
  spoken = [];
  globalThis.speechSynthesis = { cancel() {}, speak: (u) => spoken.push(u.text), getVoices: () => [] };
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
});
afterEach(() => {
  mock.timers.reset();
  restore();
  delete globalThis.speechSynthesis;
  delete globalThis.SpeechSynthesisUtterance;
});

test('the Box round speaks the same full prompt it prints, and the repeat button says it again', () => {
  const rng = seeded(5);
  let first = true;
  mock.method(Math, 'random', () => { if (first) { first = false; return 23.5 / 26; } return rng(); });
  const container = makeContainer();
  let handle;
  try { handle = firstSounds.play(container, 10, () => {}); } finally { Math.random.mock.restore(); }
  assert.equal(findAll(container, 'sound-object')[0].textContent, '📦');
  const printed = findAll(container, 'cp-prompt')[0].textContent;
  assert.equal(printed, 'Which letter ends this word? Box.');
  assert.equal(spoken[spoken.length - 1], printed);
  spoken.length = 0;
  findAll(container, 'sound-repeat')[0].onclick();
  assert.deepEqual(spoken, [printed]);
  handle.stop();
});
