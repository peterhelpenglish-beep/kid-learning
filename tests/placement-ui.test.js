import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { runPlacement, showFirstRun, NEXT_MS, DONE_MS, TAP_GUARD_MS } from '../src/placement-ui.js';
import { buildQuestions } from '../src/placement.js';
import { loadState, saveState } from '../src/state.js';
import { installFakeDom, findAll, makeContainer } from './helpers/fake-dom.js';

const fakeStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

const seeded = (seed) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

const NOW = new Date(2026, 11, 30, 10, 0);

let restore;
beforeEach(() => {
  restore = installFakeDom();
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
});
afterEach(() => {
  mock.timers.reset();
  restore();
});

function answer(container, value) {
  mock.timers.tick(TAP_GUARD_MS);
  findAll(container, 'pl-choice').find((c) => Number(c.dataset.value) === value).fire('click');
  mock.timers.tick(NEXT_MS);
}

function setup(seed = 3) {
  const storage = fakeStorage();
  saveState(storage, { ...loadState(storage), stars: 5, xp: 20, sessions: 2, streak: 1, lastSessionDate: '2026-12-29' });
  const container = makeContainer();
  let done = 0;
  runPlacement(container, storage, NOW, () => { done += 1; }, seeded(seed));
  return { storage, container, questions: buildQuestions(seeded(seed)), isDone: () => done };
}

test('all-correct run asks 8 questions, saves levels and placement, and calls onDone', () => {
  const { storage, container, questions, isDone } = setup();
  questions.forEach((q) => answer(container, q.answer));
  assert.equal(isDone(), 0);
  assert.match(container.children[0].children[1].textContent, /Great job/);
  mock.timers.tick(DONE_MS);
  assert.equal(isDone(), 1);
  const s = loadState(storage);
  assert.deepEqual(s.difficulty, { count: 7, feed: 6 });
  assert.deepEqual(s.placement, { done: true, mode: 'child', date: '2026-12-30' });
  const queue = JSON.parse(storage.getItem('xk.queue'));
  assert.deepEqual(queue.map((e) => e.type), ['placement_done']);
  assert.deepEqual(queue[0].data, { mode: 'child', count: 7, feed: 6 });
});

test('two wrong answers in a row end the placement early and keep the lowest levels', () => {
  const { storage, container, questions, isDone } = setup();
  const wrong = (q) => q.choices.find((c) => c !== q.answer);
  answer(container, wrong(questions[0]));
  assert.equal(findAll(container, 'pl-choice').length, 3);
  answer(container, wrong(questions[1]));
  assert.equal(findAll(container, 'pl-choice').length, 0);
  mock.timers.tick(DONE_MS);
  assert.equal(isDone(), 1);
  const s = loadState(storage);
  assert.deepEqual(s.difficulty, { count: 1, feed: 1 });
  assert.equal(s.placement.mode, 'child');
});

test('placement is neutral: no star changes, no wrong message, no session progress', () => {
  const { storage, container, questions } = setup();
  const q = questions[0];
  mock.timers.tick(TAP_GUARD_MS);
  findAll(container, 'pl-choice').find((c) => Number(c.dataset.value) !== q.answer).fire('click');
  const text = findAll(container, 'pl-status')[0].textContent;
  assert.equal(text, 'Okay!');
  assert.equal(findAll(container, 'star-burst').length, 0);
  mock.timers.tick(NEXT_MS);
  questions.slice(1).forEach((x) => answer(container, x.answer));
  mock.timers.tick(DONE_MS);
  const s = loadState(storage);
  assert.deepEqual([s.stars, s.xp, s.sessions, s.streak, s.lastSessionDate], [5, 20, 2, 1, '2026-12-29']);
});

test('answers are ignored while the next question is pending and choices are 3 buttons', () => {
  const { container, questions } = setup();
  mock.timers.tick(TAP_GUARD_MS);
  const choices = findAll(container, 'pl-choice');
  assert.equal(choices.length, 3);
  choices.find((c) => Number(c.dataset.value) === questions[0].answer).fire('click');
  choices.forEach((c) => c.fire('click'));
  mock.timers.tick(NEXT_MS);
  answer(container, questions[1].answer);
  assert.equal(findAll(container, 'star-pip').filter((p) => p.classes.has('on')).length, 2);
});

test('stop() cancels pending steps so nothing is saved', () => {
  const storage = fakeStorage();
  const container = makeContainer();
  const handle = runPlacement(container, storage, NOW, () => {}, seeded(3));
  mock.timers.tick(TAP_GUARD_MS);
  const first = findAll(container, 'pl-choice')[0];
  first.fire('click');
  handle.stop();
  mock.timers.tick(10000);
  assert.equal(loadState(storage).placement, null);
});

test('first-run screen greets as Dino and wires both buttons', () => {
  const container = makeContainer();
  const calls = [];
  showFirstRun(container, fakeStorage(), () => calls.push('play'), () => calls.push('parent'));
  const screen = container.children[0];
  assert.equal(findAll(container, 'title')[0].textContent, "Hi! I'm Dino");
  const play = findAll(container, 'btn')[0];
  const parent = findAll(container, 'first-run-parent')[0];
  assert.equal(play.textContent, 'Play with Dino');
  assert.equal(parent.textContent, 'Phụ huynh chọn mức');
  play.fire('click');
  parent.fire('click');
  assert.deepEqual(calls, ['play', 'parent']);
  assert.ok(screen.classes.has('first-run'));
});

test('taps in the first 400 ms of a question are ignored, so a double tap on Play is not an answer', () => {
  assert.equal(TAP_GUARD_MS, 400);
  const { container, questions } = setup();
  const right = () => findAll(container, 'pl-choice').find((c) => Number(c.dataset.value) === questions[0].answer);
  right().fire('click');
  mock.timers.tick(TAP_GUARD_MS - 1);
  right().fire('click');
  assert.equal(findAll(container, 'pl-status')[0].textContent, '');
  mock.timers.tick(1);
  right().fire('click');
  assert.equal(findAll(container, 'pl-status')[0].textContent, 'Okay!');
  mock.timers.tick(NEXT_MS);
  assert.equal(findAll(container, 'star-pip').filter((p) => p.classes.has('on')).length, 1);
  findAll(container, 'pl-choice')[0].fire('click');
  assert.equal(findAll(container, 'star-pip').filter((p) => p.classes.has('on')).length, 1);
  assert.equal(findAll(container, 'pl-status')[0].textContent, '');
});

test('tapping the robot repeats the spoken question', () => {
  const spoken = [];
  globalThis.speechSynthesis = { cancel() {}, speak: (u) => spoken.push(u.text), getVoices: () => [] };
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  try {
    const { container } = setup();
    assert.equal(spoken.length, 1);
    const robot = findAll(container, 'pl-robot')[0];
    robot.fire('click');
    assert.deepEqual(spoken, [spoken[0], spoken[0]]);
  } finally {
    delete globalThis.speechSynthesis;
    delete globalThis.SpeechSynthesisUtterance;
  }
});
