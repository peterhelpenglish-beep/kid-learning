import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { makeGate, attachLongPress, openParentForm, attachParentAccess, HOLD_MS } from '../src/parent.js';
import { getSheetUrl } from '../src/config.js';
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

test('a valid link is saved and reported as Saved', () => {
  const host = makeContainer();
  const s = fakeStorage();
  openParentForm(host, s, () => 0.3);
  solveGate(host);
  one(host, 'pf-url').value = `  ${GOOD}  `;
  one(host, 'pf-save').fire('click');
  assert.equal(one(host, 'pf-status').textContent, 'Saved');
  assert.equal(getSheetUrl(s), GOOD);
});

test('an invalid link is rejected, shows Invalid link and is not stored', () => {
  const host = makeContainer();
  const s = fakeStorage();
  openParentForm(host, s, () => 0.3);
  solveGate(host);
  one(host, 'pf-url').value = 'https://evil.example/x';
  one(host, 'pf-save').fire('click');
  assert.equal(one(host, 'pf-status').textContent, 'Invalid link');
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
