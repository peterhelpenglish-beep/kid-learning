import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import * as countpop from '../src/games/countpop.js';
import * as feedx from '../src/games/feedx.js';
import { createLifecycle } from '../src/games/common.js';
import { installFakeDom, findAll, makeContainer } from './helpers/fake-dom.js';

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

function tapBubbles(container) {
  const prompt = findAll(container, 'cp-prompt')[0];
  const target = Number(/Pop (\d+)/.exec(prompt.textContent)[1]);
  const bubbles = findAll(container, 'bubble').slice(0, target);
  bubbles.forEach((b) => {
    b.fire('pointerdown');
    mock.timers.tick(400);
  });
  return prompt;
}

function tapAnswer(container) {
  const sum = findAll(container, 'fx-sum')[0];
  const answer = sum.textContent.split('+').reduce((t, x) => t + Number(x), 0);
  const token = findAll(container, 'token').find((t) => Number(t.dataset.value) === answer);
  token.fire('pointerdown');
  token.fire('pointerup');
  return token;
}

test('createLifecycle stop cancels pending timers and silences speech', () => {
  const said = [];
  const life = createLifecycle((t) => said.push(t));
  let fired = 0;
  life.later(() => { fired += 1; }, 100);
  life.say('a');
  life.stop();
  life.say('b');
  mock.timers.tick(1000);
  assert.equal(fired, 0);
  assert.deepEqual(said, ['a']);
  assert.equal(life.finished, true);
});

test('Count & Pop stop() prevents the next round, onDone and speech', () => {
  const container = makeContainer();
  let done = 0;
  const handle = countpop.play(container, 1, () => { done += 1; });
  const prompt = tapBubbles(container);
  const before = prompt.textContent;
  const spokenBefore = spoken.length;
  const result = handle.stop();
  assert.deepEqual(result, { correct: 1, total: 1, stars: 1 });
  mock.timers.tick(5000);
  assert.equal(done, 0);
  assert.equal(prompt.textContent, before);
  assert.equal(spoken.length, spokenBefore);
});

test('Count & Pop finishes once with all stars when played through', () => {
  const container = makeContainer();
  const results = [];
  countpop.play(container, 1, (r) => results.push(r));
  for (let i = 0; i < 6; i += 1) {
    tapBubbles(container);
    mock.timers.tick(1600);
  }
  assert.equal(results.length, 1);
  assert.deepEqual(results[0], { correct: 6, total: 6, stars: 6 });
});

test('Feed X stop() prevents the next round, onDone and speech', () => {
  const container = makeContainer();
  let done = 0;
  const handle = feedx.play(container, 1, () => { done += 1; });
  tapAnswer(container);
  const spokenBefore = spoken.length;
  const sum = findAll(container, 'fx-sum')[0];
  const result = handle.stop();
  assert.equal(result.stars, 1);
  assert.equal(result.total, 1);
  mock.timers.tick(5000);
  assert.equal(done, 0);
  assert.equal(findAll(container, 'fx-sum')[0], sum);
  assert.equal(spoken.length, spokenBefore);
});

test('Feed X resets the drag when pointer capture is lost', () => {
  const container = makeContainer();
  feedx.play(container, 1, () => {});
  const token = findAll(container, 'token')[0];
  token.fire('pointerdown', { clientX: 0, clientY: 0 });
  token.fire('pointermove', { clientX: 60, clientY: 60 });
  assert.ok(token.classList.contains('dragging'));
  token.fire('lostpointercapture');
  assert.equal(token.classList.contains('dragging'), false);
  assert.equal(token.style.transform, '');
});
