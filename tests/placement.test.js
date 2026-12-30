import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQuestions, scorePlacement, shouldStop, savePlacement, adoptExistingPlayer,
  PARENT_COUNT_LEVELS, PARENT_ADD_LEVELS,
} from '../src/placement.js';
import { maxTarget } from '../src/games/countpop.js';
import { maxSum } from '../src/games/feedx.js';
import { loadState, saveState } from '../src/state.js';

const fake = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const ans = (kind, correct) => ({ kind, correct });

test('buildQuestions returns 8 questions ordered easy to hard with valid choices', () => {
  for (let seed = 1; seed <= 50; seed += 1) {
    const qs = buildQuestions(seeded(seed));
    assert.deepEqual(qs.map((q) => q.kind), ['count', 'count', 'count', 'numeral', 'add5', 'add5', 'add10', 'add10']);
    assert.ok(qs[0].answer >= 1 && qs[0].answer <= 3);
    assert.ok(qs[1].answer >= 4 && qs[1].answer <= 6);
    assert.ok(qs[2].answer >= 7 && qs[2].answer <= 10);
    assert.ok(qs[3].answer >= 1 && qs[3].answer <= 10);
    qs.slice(4, 6).forEach((q) => assert.ok(q.a >= 1 && q.b >= 1 && q.a + q.b <= 5));
    qs.slice(6).forEach((q) => assert.ok(q.a >= 1 && q.b >= 1 && q.a + q.b > 5 && q.a + q.b <= 10));
    qs.forEach((q) => {
      if (q.a !== undefined) assert.equal(q.answer, q.a + q.b);
      assert.equal(q.choices.length, 3);
      assert.equal(new Set(q.choices).size, 3);
      assert.ok(q.choices.includes(q.answer));
      q.choices.forEach((c) => assert.ok(c >= 1 && c <= 10));
    });
  }
});

test('buildQuestions is deterministic for a seeded rng and varies across seeds', () => {
  assert.deepEqual(buildQuestions(seeded(7)), buildQuestions(seeded(7)));
  assert.notDeepEqual(buildQuestions(seeded(7)), buildQuestions(seeded(8)));
});

test('scorePlacement: all wrong gives the lowest levels', () => {
  const all = ['count', 'count', 'count', 'numeral', 'add5', 'add5', 'add10', 'add10'].map((k) => ans(k, false));
  assert.deepEqual(scorePlacement(all), { count: 1, feed: 1 });
  assert.deepEqual(scorePlacement([]), { count: 1, feed: 1 });
});

test('scorePlacement: all right gives count 7 and feed 6', () => {
  const all = ['count', 'count', 'count', 'numeral', 'add5', 'add5', 'add10', 'add10'].map((k) => ans(k, true));
  assert.deepEqual(scorePlacement(all), { count: 7, feed: 6 });
});

test('scorePlacement boundaries for counting', () => {
  const count = (n) => scorePlacement(['count', 'count', 'count', 'numeral'].map((k, i) => ans(k, i < n))).count;
  assert.deepEqual([0, 1, 2, 3, 4].map(count), [1, 3, 5, 7, 7]);
});

test('scorePlacement boundaries for addition', () => {
  const feed = (a5, a10) => scorePlacement([
    ans('add5', a5 > 0), ans('add5', a5 > 1), ans('add10', a10 > 0), ans('add10', a10 > 1),
  ]).feed;
  assert.equal(feed(0, 0), 1);
  assert.equal(feed(1, 0), 2);
  assert.equal(feed(2, 0), 3);
  assert.equal(feed(0, 1), 4);
  assert.equal(feed(2, 1), 6);
  assert.equal(feed(0, 2), 5);
  assert.equal(feed(2, 2), 6);
  assert.equal(feed(2, 0) < feed(0, 1), true);
});

test('scorePlacement ignores unanswered questions after an early stop', () => {
  assert.deepEqual(scorePlacement([ans('count', true), ans('count', false), ans('count', false)]), { count: 3, feed: 1 });
});

test('shouldStop is true after two wrong answers in a row only', () => {
  assert.equal(shouldStop([]), false);
  assert.equal(shouldStop([ans('count', false)]), false);
  assert.equal(shouldStop([ans('count', false), ans('count', true)]), false);
  assert.equal(shouldStop([ans('count', false), ans('count', true), ans('count', false)]), false);
  assert.equal(shouldStop([ans('count', true), ans('count', false), ans('count', false)]), true);
  assert.equal(shouldStop([ans('count', false), ans('count', false), ans('count', true)]), false);
});

test('savePlacement stores levels and placement, queues one event and leaves progress alone', () => {
  const storage = fake();
  saveState(storage, { ...loadState(storage), stars: 9, xp: 30, sessions: 3, streak: 2, lastSessionDate: '2026-12-29' });
  savePlacement(storage, 'child', { count: 5, feed: 3 }, '2026-12-30');
  const s = loadState(storage);
  assert.deepEqual(s.difficulty, { count: 5, feed: 3 });
  assert.deepEqual(s.placement, { done: true, mode: 'child', date: '2026-12-30' });
  assert.deepEqual([s.stars, s.xp, s.sessions, s.streak, s.lastSessionDate], [9, 30, 3, 2, '2026-12-29']);
  const queue = JSON.parse(storage.getItem('xk.queue'));
  assert.equal(queue.length, 1);
  assert.equal(queue[0].type, 'placement_done');
  assert.deepEqual(queue[0].data, { mode: 'child', count: 5, feed: 3 });
  assert.match(queue[0].at, /^\d{4}-\d{2}-\d{2}T/);
});

const limitOf = (label) => Number(label.match(/(\d+)$/)[1]);
const lowest = (fn, need) => {
  for (let level = 1; level <= 10; level += 1) if (fn(level) >= need) return level;
  return 10;
};

test('parent count options map to the lowest real level that covers the label', () => {
  const [none, ...rest] = PARENT_COUNT_LEVELS;
  assert.equal(none.level, 1);
  assert.deepEqual(rest.map((o) => o.label), ['Đếm 1-10', 'Đếm 1-20']);
  rest.forEach((o) => {
    assert.equal(o.level, lowest(maxTarget, limitOf(o.label)), o.label);
    assert.ok(maxTarget(o.level) >= limitOf(o.label), o.label);
  });
});

test('parent addition options map to the lowest real level that covers the label', () => {
  const [none, ...rest] = PARENT_ADD_LEVELS;
  assert.equal(none.level, 1);
  assert.deepEqual(rest.map((o) => o.label), ['Trong 5', 'Trong 10']);
  rest.forEach((o) => {
    assert.equal(o.level, lowest(maxSum, limitOf(o.label)), o.label);
    assert.ok(maxSum(o.level) >= limitOf(o.label), o.label);
  });
});

test('a child who counts the 7-10 question lands on a level that reaches 10', () => {
  for (let mask = 0; mask < 16; mask += 1) {
    const answers = ['count', 'count', 'count', 'numeral'].map((k, i) => ans(k, Boolean(mask & (1 << i))));
    const { count } = scorePlacement(answers);
    if (answers[2].correct) assert.ok(maxTarget(count) >= 10, `mask ${mask} -> level ${count}`);
  }
});

const legacyStorage = (extra) => {
  const s = fake();
  s.setItem('xk.state', JSON.stringify({ stars: 4, difficulty: { count: 4, feed: 2 }, ...extra }));
  return s;
};

test('adoptExistingPlayer marks players with progress as placed and keeps their difficulty', () => {
  [{ sessions: 3 }, { xp: 10 }].forEach((extra) => {
    const storage = legacyStorage(extra);
    assert.equal(adoptExistingPlayer(storage, '2026-12-30'), true);
    const s = loadState(storage);
    assert.deepEqual(s.placement, { done: true, mode: 'child', date: '2026-12-30' });
    assert.deepEqual(s.difficulty, { count: 4, feed: 2 });
    assert.equal(storage.getItem('xk.queue'), null);
  });
});

test('adoptExistingPlayer leaves new players, placed players and parent redo alone', () => {
  const fresh = fake();
  assert.equal(adoptExistingPlayer(fresh, '2026-12-30'), false);
  assert.equal(loadState(fresh).placement, null);
  assert.equal(adoptExistingPlayer(legacyStorage({}), '2026-12-30'), false);
  const placed = legacyStorage({ sessions: 2, placement: { done: true, mode: 'parent', date: '2026-12-01' } });
  assert.equal(adoptExistingPlayer(placed, '2026-12-30'), false);
  assert.equal(loadState(placed).placement.mode, 'parent');
  const redo = legacyStorage({ sessions: 2, xp: 20 });
  saveState(redo, { ...loadState(redo), placement: null });
  assert.equal(adoptExistingPlayer(redo, '2026-12-30'), false);
  assert.equal(loadState(redo).placement, null);
});
