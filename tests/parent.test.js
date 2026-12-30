import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { PARENT_COUNT_LEVELS, PARENT_ADD_LEVELS } from '../src/placement.js';
import { makeGate, attachLongPress, openParentForm, attachParentAccess, HOLD_MS } from '../src/parent.js';
import { getSheetUrl } from '../src/config.js';
import { loadState } from '../src/state.js';
import { installFakeDom, findAll, makeContainer } from './helpers/fake-dom.js';

const GOOD = 'https://script.google.com/macros/s/ABC/exec';

const fakeStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

let restore;
beforeEach(() => {
  restore = installFakeDom();
  mock.timers.enable({ apis: ['setTimeout'] });
});
afterEach(() => {
  mock.timers.reset();
  restore();
});

const one = (root, cls) => findAll(root, cls)[0];

test('makeGate builds a sum question with a numeric answer and varies with the rng', () => {
  const g = makeGate(() => 0);
  assert.match(g.question, /^\d+ \+ \d+ = \?$/);
  const [a, b] = g.question.match(/\d+/g).map(Number);
  assert.equal(g.answer, a + b);
  assert.notDeepEqual(makeGate(() => 0), makeGate(() => 0.99));
});

test('HOLD_MS is 3 seconds', () => {
  assert.equal(HOLD_MS, 3000);
});

test('long press fires after 3 s and a short press does not', () => {
  const node = makeContainer();
  let fired = 0;
  attachLongPress(node, () => { fired += 1; });
  node.fire('pointerdown');
  mock.timers.tick(2900);
  node.fire('pointerup');
  mock.timers.tick(5000);
  assert.equal(fired, 0);
  node.fire('pointerdown');
  mock.timers.tick(3000);
  assert.equal(fired, 1);
  node.fire('pointerup');
  mock.timers.tick(5000);
  assert.equal(fired, 1);
});

test('pointercancel cancels the hold and a second finger does not restart it', () => {
  const node = makeContainer();
  let fired = 0;
  attachLongPress(node, () => { fired += 1; });
  node.fire('pointerdown');
  mock.timers.tick(1000);
  node.fire('pointerdown');
  mock.timers.tick(2000);
  assert.equal(fired, 1);
  node.fire('pointerdown');
  node.fire('pointercancel');
  mock.timers.tick(5000);
  assert.equal(fired, 1);
});

test('the form asks the math question first and hides the URL field until it is solved', () => {
  const host = makeContainer();
  openParentForm(host, fakeStorage(), () => 0);
  assert.equal(findAll(host, 'pf-url').length, 0);
  const q = one(host, 'pf-question');
  const answer = q.textContent.match(/\d+/g).map(Number).reduce((s, n) => s + n, 0);
  const input = one(host, 'pf-answer');
  input.value = String(answer + 1);
  one(host, 'pf-ok').fire('click');
  assert.equal(findAll(host, 'pf-url').length, 0);
  const q2 = one(host, 'pf-question');
  const answer2 = q2.textContent.match(/\d+/g).map(Number).reduce((s, n) => s + n, 0);
  one(host, 'pf-answer').value = String(answer2);
  one(host, 'pf-ok').fire('click');
  assert.equal(findAll(host, 'pf-url').length, 1);
});

function solveGate(host) {
  const sum = one(host, 'pf-question').textContent.match(/\d+/g).map(Number).reduce((s, n) => s + n, 0);
  one(host, 'pf-answer').value = String(sum);
  one(host, 'pf-ok').fire('click');
}

test('a valid link is saved and reported as Đã lưu', () => {
  const host = makeContainer();
  const s = fakeStorage();
  openParentForm(host, s, () => 0.3);
  solveGate(host);
  one(host, 'pf-url').value = `  ${GOOD}  `;
  one(host, 'pf-save').fire('click');
  assert.equal(one(host, 'pf-status').textContent, 'Đã lưu');
  assert.equal(getSheetUrl(s), GOOD);
});

test('an invalid link is rejected, shows Link không hợp lệ and is not stored', () => {
  const host = makeContainer();
  const s = fakeStorage();
  openParentForm(host, s, () => 0.3);
  solveGate(host);
  one(host, 'pf-url').value = 'https://evil.example/x';
  one(host, 'pf-save').fire('click');
  assert.equal(one(host, 'pf-status').textContent, 'Link không hợp lệ');
  assert.equal(getSheetUrl(s), '');
});

test('opening twice keeps a single form and Close removes it', () => {
  const host = makeContainer();
  const s = fakeStorage();
  openParentForm(host, s);
  openParentForm(host, s);
  assert.equal(findAll(host, 'parent-form').length, 1);
  one(host, 'pf-close').fire('click');
  assert.equal(findAll(host, 'parent-form').length, 0);
});

test('attachParentAccess opens the form after a 3 s hold', () => {
  const host = makeContainer();
  const node = makeContainer();
  attachParentAccess(node, host, fakeStorage());
  node.fire('pointerdown');
  mock.timers.tick(3000);
  assert.equal(findAll(host, 'parent-form').length, 1);
});

test('placement controls stay hidden until the gate is solved', () => {
  const host = makeContainer();
  openParentForm(host, fakeStorage(), () => 0);
  assert.equal(findAll(host, 'pf-select').length, 0);
  assert.equal(findAll(host, 'pf-redo').length, 0);
  solveGate(host);
  assert.equal(findAll(host, 'pf-select').length, 2);
  assert.equal(findAll(host, 'pf-redo')[0].textContent, 'Làm lại chẩn đoán');
});

test('saving levels stores difficulty and a parent placement and queues placement_done', () => {
  const host = makeContainer();
  const s = fakeStorage();
  openParentForm(host, s, () => 0.3);
  solveGate(host);
  const [count, add] = findAll(host, 'pf-select');
  assert.deepEqual(count.children.map((o) => o.value), PARENT_COUNT_LEVELS.map((o) => String(o.level)));
  assert.deepEqual(add.children.map((o) => o.value), PARENT_ADD_LEVELS.map((o) => String(o.level)));
  count.value = String(PARENT_COUNT_LEVELS[2].level);
  add.value = String(PARENT_ADD_LEVELS[1].level);
  one(host, 'pf-level-save').fire('click');
  const state = loadState(s);
  assert.deepEqual(state.difficulty, { count: PARENT_COUNT_LEVELS[2].level, feed: PARENT_ADD_LEVELS[1].level });
  assert.equal(state.placement.mode, 'parent');
  assert.match(state.placement.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual([state.stars, state.xp, state.sessions, state.lastSessionDate], [0, 0, 0, null]);
  const queue = JSON.parse(s.getItem('xk.queue'));
  assert.deepEqual(queue.map((e) => [e.type, e.data]), [['placement_done', { mode: 'parent', count: PARENT_COUNT_LEVELS[2].level, feed: PARENT_ADD_LEVELS[1].level }]]);
});

test('the redo button clears placement but keeps progress and difficulty', () => {
  const host = makeContainer();
  const s = fakeStorage();
  s.setItem('xk.state', JSON.stringify({
    stars: 8, xp: 20, difficulty: { count: 4, feed: 2 }, placement: { done: true, mode: 'child', date: '2026-12-30' },
  }));
  openParentForm(host, s, () => 0.3);
  solveGate(host);
  one(host, 'pf-redo').fire('click');
  const state = loadState(s);
  assert.equal(state.placement, null);
  assert.deepEqual([state.stars, state.xp, state.difficulty], [8, 20, { count: 4, feed: 2 }]);
});

test('the close button is labelled Đóng', () => {
  const host = makeContainer();
  openParentForm(host, fakeStorage());
  assert.equal(one(host, 'pf-close').textContent, 'Đóng');
});

test('onChange runs right after saving levels or redo, not on Close', () => {
  const s = fakeStorage();
  let calls = 0;
  const host = makeContainer();
  openParentForm(host, s, () => 0.3, () => { calls += 1; });
  solveGate(host);
  one(host, 'pf-close').fire('click');
  assert.equal(calls, 0);
  openParentForm(host, s, () => 0.3, () => { calls += 1; });
  solveGate(host);
  one(host, 'pf-level-save').fire('click');
  assert.equal(calls, 1);
  one(host, 'pf-redo').fire('click');
  assert.equal(calls, 2);
  one(host, 'pf-close').fire('click');
  assert.equal(calls, 2);
});

test('the form stays on screen with its status after onChange re-renders the host', () => {
  const s = fakeStorage();
  const host = makeContainer();
  const rerender = () => { host.innerHTML = ''; };
  openParentForm(host, s, () => 0.3, rerender);
  solveGate(host);
  one(host, 'pf-level-save').fire('click');
  assert.equal(findAll(host, 'parent-form').length, 1);
  assert.equal(one(host, 'pf-level-status').textContent, 'Đã lưu');
});

test('redo says the diagnosis is tomorrow when today is locked, otherwise right away', () => {
  const today = new Date();
  const pad = (v) => String(v).padStart(2, '0');
  const iso = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  const redoStatus = (state) => {
    const s = fakeStorage();
    s.setItem('xk.state', JSON.stringify(state));
    const host = makeContainer();
    openParentForm(host, s, () => 0.3);
    solveGate(host);
    one(host, 'pf-redo').fire('click');
    return one(host, 'pf-level-status').textContent;
  };
  assert.equal(redoStatus({ sessions: 1, lastSessionDate: iso }), 'Bé sẽ chơi chẩn đoán từ ngày mai');
  assert.equal(redoStatus({ sessions: 1, lastSessionDate: '2020-01-01' }), 'Bé sẽ chơi chẩn đoán lại');
});

test('levels that are not in the dropdown survive Save untouched, in both parent views', () => {
  const s = fakeStorage();
  s.setItem('xk.state', JSON.stringify({ difficulty: { count: 4, feed: 4 } }));
  const host = makeContainer();
  openParentForm(host, s, () => 0.3);
  solveGate(host);
  const [count, add] = findAll(host, 'pf-select');
  assert.equal(count.value, String(PARENT_COUNT_LEVELS[0].level));
  assert.equal(add.value, String(PARENT_ADD_LEVELS[1].level));
  one(host, 'pf-level-save').fire('click');
  assert.deepEqual(loadState(s).difficulty, { count: 4, feed: 4 });

  const modeHost = makeContainer();
  openParentForm(modeHost, s, () => 0.3);
  solveGate(modeHost);
  one(modeHost, 'pf-open-mode').fire('click');
  one(modeHost, 'pf-level-save').fire('click');
  assert.deepEqual(loadState(s).difficulty, { count: 4, feed: 4 });
});

test('changing a select does store the chosen level, even below the current one', () => {
  const s = fakeStorage();
  s.setItem('xk.state', JSON.stringify({ difficulty: { count: 4, feed: 4 } }));
  const host = makeContainer();
  openParentForm(host, s, () => 0.3);
  solveGate(host);
  const [count, add] = findAll(host, 'pf-select');
  count.value = String(PARENT_COUNT_LEVELS[1].level);
  add.value = String(PARENT_ADD_LEVELS[0].level);
  one(host, 'pf-level-save').fire('click');
  assert.deepEqual(loadState(s).difficulty, { count: PARENT_COUNT_LEVELS[1].level, feed: PARENT_ADD_LEVELS[0].level });
});
