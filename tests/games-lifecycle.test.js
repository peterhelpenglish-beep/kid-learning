import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import * as countpop from '../src/games/countpop.js';
import * as feedx from '../src/games/feedx.js';
import * as takeAway from '../src/games/take-away.js';
import * as moreLess from '../src/games/more-less.js';
import * as numberTrain from '../src/games/number-train.js';
import * as wordProblem from '../src/games/word-problem.js';
import { createLifecycle, closingDelay } from '../src/games/common.js';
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

function buildNumber(container) {
  const prompt = findAll(container, 'cp-prompt')[0];
  const target = Number(/build (\d+)/.exec(prompt.textContent)[1]);
  for (let i = 0; i < target; i += 1) {
    findAll(container, 'cp-tray')[0].fire('click');
    mock.timers.tick(400);
  }
  return prompt;
}

const fxPrompt = (container) => findAll(container, 'fx-prompt')[0].textContent;
const fxToken = (container, value) => findAll(container, 'fx-token').find((t) => Number(t.dataset.value) === value);
const stackCounts = (container) => findAll(container, 'block-stack').map((s) => Number(s.dataset.count));

// The numeral that answers the current Join the blocks round, whichever kind it is.
function feedAnswer(container) {
  const prompt = fxPrompt(container);
  const missing = /^(\d+) is (\d+) and/.exec(prompt);
  if (missing) return Number(missing[1]) - Number(missing[2]);
  return stackCounts(container).reduce((t, n) => t + n, 0);
}

function tapAnswer(container) {
  const answer = feedAnswer(container);
  const join = findAll(container, 'fx-join')[0];
  if (join) {
    join.fire('click');
    mock.timers.tick(400);
  }
  const token = fxToken(container, answer);
  token.fire('click');
  mock.timers.tick(400);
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
  const prompt = buildNumber(container);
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
    buildNumber(container);
    mock.timers.tick(6000);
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
  const prompt = findAll(container, 'fx-prompt')[0];
  const before = prompt.textContent;
  const result = handle.stop();
  assert.equal(result.stars, 1);
  assert.equal(result.total, 1);
  mock.timers.tick(5000);
  assert.equal(done, 0);
  assert.equal(prompt.textContent, before);
  assert.equal(spoken.length, spokenBefore);
});

test('Feed X finishes once with all stars when played through', () => {
  const container = makeContainer();
  const results = [];
  feedx.play(container, 6, (r) => results.push(r));
  for (let i = 0; i < 6; i += 1) {
    tapAnswer(container);
    mock.timers.tick(6000);
  }
  assert.equal(results.length, 1);
  assert.deepEqual(results[0], { correct: 6, total: 6, stars: 6 });
});

// Level 2 with the highest random draw is always "4 and 1".
function startJoin() {
  mock.method(Math, 'random', () => 0.99);
  try {
    const container = makeContainer();
    const handle = feedx.play(container, 2, () => {});
    return { container, handle };
  } finally {
    Math.random.mock.restore();
  }
}

test('Feed X: two stacks are shown first; Join merges them with the count aloud, then numerals appear', () => {
  const { container } = startJoin();
  assert.equal(fxPrompt(container), '4 and 1, how many?');
  assert.deepEqual(stackCounts(container), [4, 1]);
  assert.equal(findAll(container, 'fx-token').length, 0);
  assert.equal(findAll(container, 'fx-split').length, 0);
  spoken.length = 0;
  findAll(container, 'fx-join')[0].fire('click');
  mock.timers.tick(400);
  assert.deepEqual(stackCounts(container), [5]);
  assert.equal(findAll(container, 'block-numeral').length, 0, 'the total is not printed before the child answers');
  assert.equal(spoken[0], 'one, two, three, four, five');
  assert.equal(findAll(container, 'fx-token').length, 3);
  assert.ok(fxToken(container, 5));
  assert.equal(findAll(container, 'fx-join').length, 0);
});

test('Feed X: Split shows the two parts again and Join merges them again, without ending the round', () => {
  const { container, handle } = startJoin();
  findAll(container, 'fx-join')[0].fire('click');
  mock.timers.tick(400);
  findAll(container, 'fx-split')[0].fire('click');
  mock.timers.tick(400);
  assert.deepEqual(stackCounts(container), [4, 1]);
  assert.equal(findAll(container, 'fx-token').length, 3);
  assert.equal(findAll(container, 'fx-split').length, 0);
  findAll(container, 'fx-join')[0].fire('click');
  mock.timers.tick(400);
  assert.deepEqual(stackCounts(container), [5]);
  assert.deepEqual(handle.stop(), { correct: 0, total: 0, stars: 0 });
});

test('Feed X: the right numeral scores first try; the next round is a fresh prompt', () => {
  const { container, handle } = startJoin();
  const token = tapAnswer(container);
  assert.ok(token.classList.contains('correct'));
  assert.ok(spoken.some((t) => /^four and one make five/.test(t)));
  assert.deepEqual(handle.stop(), { correct: 1, total: 1, stars: 1 });
});

test('Feed X: two misses highlight the right numeral; the star stays and correct drops', () => {
  const { container, handle } = startJoin();
  findAll(container, 'fx-join')[0].fire('click');
  mock.timers.tick(400);
  const wrong = findAll(container, 'fx-token').find((t) => Number(t.dataset.value) !== 5);
  wrong.fire('click');
  mock.timers.tick(400);
  assert.equal(findAll(container, 'hint').length, 0);
  assert.ok(spoken.some((t) => /^Try again/.test(t)));
  wrong.fire('click');
  mock.timers.tick(400);
  assert.equal(findAll(container, 'hint').length, 1);
  assert.equal(findAll(container, 'hint')[0].dataset.value, '5');
  fxToken(container, 5).fire('click');
  mock.timers.tick(400);
  assert.deepEqual(handle.stop(), { correct: 0, total: 1, stars: 1 });
});

test('Feed X level 1 shows a single stack with numerals at once and no Join', () => {
  const container = makeContainer();
  feedx.play(container, 1, () => {});
  assert.match(fxPrompt(container), /^How many blocks\?$/);
  assert.equal(stackCounts(container).length, 1);
  assert.equal(findAll(container, 'fx-join').length, 0);
  assert.equal(findAll(container, 'fx-token').length, 3);
  assert.ok(fxToken(container, stackCounts(container)[0]));
});

test('Feed X never asks for a missing part below level 5; from level 5 every second round does', () => {
  [1, 2, 3, 4].forEach((level) => {
    const container = makeContainer();
    feedx.play(container, level, () => {});
    assert.doesNotMatch(fxPrompt(container), /\.\.\.\?/);
    tapAnswer(container);
    mock.timers.tick(6000);
    assert.doesNotMatch(fxPrompt(container), /\.\.\.\?/, 'the second round is still a join at levels below 5');
  });
  const container = makeContainer();
  feedx.play(container, 5, () => {});
  for (let i = 0; i < 6; i += 1) {
    assert.equal(/^\d+ is \d+ and \.\.\.\?$/.test(fxPrompt(container)), i % 2 === 1, `round ${i}`);
    tapAnswer(container);
    mock.timers.tick(6000);
  }
});

test('Feed X: a missing-part round shows the known part and a ? cover, takes the part by numeral and reveals it', () => {
  const container = makeContainer();
  const handle = feedx.play(container, 5, () => {});
  tapAnswer(container);
  mock.timers.tick(6000);
  const [, whole, known] = /^(\d+) is (\d+) and/.exec(fxPrompt(container)).map(Number);
  assert.deepEqual(stackCounts(container), [known]);
  assert.equal(findAll(container, 'fx-cover').length, 1);
  assert.equal(findAll(container, 'fx-join').length, 0);
  assert.equal(findAll(container, 'fx-token').length, 3);
  spoken.length = 0;
  const missing = whole - known;
  assert.ok(fxToken(container, missing));
  fxToken(container, missing).fire('click');
  mock.timers.tick(400);
  assert.equal(findAll(container, 'fx-cover').length, 0);
  assert.deepEqual(stackCounts(container), [known, missing]);
  assert.ok(spoken.some((t) => /make/.test(t)));
  assert.deepEqual(handle.stop(), { correct: 2, total: 2, stars: 2 });
});

test('Feed X: two misses on a missing-part round highlight the missing numeral', () => {
  const container = makeContainer();
  feedx.play(container, 5, () => {});
  tapAnswer(container);
  mock.timers.tick(6000);
  const missing = feedAnswer(container);
  const wrong = findAll(container, 'fx-token').find((t) => Number(t.dataset.value) !== missing);
  wrong.fire('click');
  mock.timers.tick(400);
  wrong.fire('click');
  mock.timers.tick(400);
  assert.equal(findAll(container, 'hint')[0].dataset.value, String(missing));
});

test('Feed X stop() during the settle pause cancels the next round', () => {
  const { container, handle } = startJoin();
  tapAnswer(container);
  handle.stop();
  const prompt = fxPrompt(container);
  mock.timers.tick(5000);
  assert.equal(fxPrompt(container), prompt);
});

test('both games show the robot in the given armor and default to training', () => {
  const cp = makeContainer();
  countpop.play(cp, 1, () => {}, 'gold');
  assert.match(findAll(cp, 'cp-robot')[0].innerHTML, /data-armor="gold"/);
  const cp2 = makeContainer();
  countpop.play(cp2, 1, () => {});
  assert.match(findAll(cp2, 'cp-robot')[0].innerHTML, /data-armor="training"/);
  const fx = makeContainer();
  feedx.play(fx, 1, () => {}, 'knight');
  assert.match(findAll(fx, 'fx-robot')[0].innerHTML, /data-armor="knight"/);
  const fx2 = makeContainer();
  feedx.play(fx2, 1, () => {});
  assert.match(findAll(fx2, 'fx-robot')[0].innerHTML, /data-armor="training"/);
});

test('Count & Pop: tapping the tray builds the stack one block at a time and counts aloud', () => {
  mock.method(Math, 'random', () => 0.99);
  try {
    const container = makeContainer();
    countpop.play(container, 1, () => {});
    const target = Number(/build (\d+)/.exec(findAll(container, 'cp-prompt')[0].textContent)[1]);
    assert.equal(target, 3);
    assert.equal(findAll(container, 'block').length, 0);
    spoken.length = 0;
    for (let i = 1; i <= target; i += 1) {
      findAll(container, 'cp-tray')[0].fire('click');
      mock.timers.tick(400);
      assert.equal(findAll(container, 'block').length, i);
      assert.equal(findAll(container, 'block-stack')[0].dataset.count, String(i));
    }
    assert.deepEqual(spoken.slice(0, 2), ['one', 'two']);
    assert.match(spoken[2], /^three\. Great job/);
  } finally {
    Math.random.mock.restore();
  }
});

test('Count & Pop: the tray hides when the stack is full, so a block can never be added past the target', () => {
  mock.method(Math, 'random', () => 0.99);
  try {
    const container = makeContainer();
    countpop.play(container, 10, () => {});
    const target = Number(/build (\d+)/.exec(findAll(container, 'cp-prompt')[0].textContent)[1]);
    assert.equal(target, 20);
    const tray = findAll(container, 'cp-tray')[0];
    for (let i = 0; i < target; i += 1) {
      assert.equal(findAll(container, 'cp-tray').length, 1);
      tray.fire('click');
      mock.timers.tick(400);
    }
    assert.equal(findAll(container, 'cp-tray').length, 0);
    tray.fire('click');
    mock.timers.tick(400);
    assert.equal(findAll(container, 'block').length, 20);
  } finally {
    Math.random.mock.restore();
  }
});

// Plays level 6 to the second round, which is the first subitise round.
function startSubitise() {
  const container = makeContainer();
  const results = [];
  const handle = countpop.play(container, 6, (r) => results.push(r));
  buildNumber(container);
  mock.timers.tick(6000);
  return { container, results, handle, count: () => Number(findAll(container, 'block-stack')[0].dataset.count) };
}
const token = (container, value) => findAll(container, 'cp-token').find((t) => Number(t.dataset.value) === value);

test('Count & Pop: a subitise round shows the stack without a numeral for 1.5 seconds, then hides it', () => {
  const { container, count } = startSubitise();
  const target = count();
  assert.equal(findAll(container, 'block-numeral').length, 0);
  assert.equal(findAll(container, 'cp-token').length, 0);
  assert.equal(findAll(container, 'cp-tray').length, 0);
  assert.equal(findAll(container, 'block').length, target);
  mock.timers.tick(1499);
  assert.equal(findAll(container, 'block-stack').length, 1);
  mock.timers.tick(1);
  assert.equal(findAll(container, 'block-stack').length, 0);
  assert.equal(findAll(container, 'block').length, 0);
  assert.ok(findAll(container, 'cp-token').length >= 3);
  assert.ok(token(container, target));
  assert.equal(findAll(container, 'cp-look').length, 1);
});

test('Count & Pop: Look again shows the stack again and then hides it', () => {
  const { container, count } = startSubitise();
  const target = count();
  mock.timers.tick(1500);
  findAll(container, 'cp-look')[0].fire('click');
  mock.timers.tick(400);
  assert.equal(findAll(container, 'block').length, target);
  mock.timers.tick(1500);
  assert.equal(findAll(container, 'block-stack').length, 0);
  assert.ok(token(container, target));
});

test('Count & Pop: the right numeral finishes the round with a first-try score', () => {
  const { container, results, handle, count } = startSubitise();
  const target = count();
  mock.timers.tick(1500);
  token(container, target).fire('click');
  mock.timers.tick(400);
  assert.equal(findAll(container, 'block-stack')[0].dataset.count, String(target));
  assert.deepEqual(handle.stop(), { correct: 2, total: 2, stars: 2 });
  assert.equal(results.length, 0);
});

test('Count & Pop: two misses highlight the right numeral and show the stack again; the star stays, correct drops', () => {
  const { container, handle, count } = startSubitise();
  const target = count();
  mock.timers.tick(1500);
  const wrong = findAll(container, 'cp-token').find((t) => Number(t.dataset.value) !== target);
  wrong.fire('click');
  mock.timers.tick(400);
  assert.equal(findAll(container, 'hint').length, 0);
  assert.ok(spoken.some((t) => /^Try again/.test(t)));
  wrong.fire('click');
  mock.timers.tick(400);
  assert.equal(findAll(container, 'hint').length, 1);
  assert.equal(findAll(container, 'hint')[0].dataset.value, String(target));
  assert.equal(findAll(container, 'block').length, target);
  mock.timers.tick(5000);
  assert.equal(findAll(container, 'block').length, target, 'the stack stays visible after the second miss');
  token(container, target).fire('click');
  mock.timers.tick(400);
  assert.deepEqual(handle.stop(), { correct: 1, total: 2, stars: 2 });
});

test('Count & Pop never subitises below level 5', () => {
  const container = makeContainer();
  countpop.play(container, 1, () => {});
  for (let i = 0; i < 6; i += 1) {
    assert.match(findAll(container, 'cp-prompt')[0].textContent, /^Let's build \d+!$/);
    assert.equal(findAll(container, 'cp-token').length, 0);
    buildNumber(container);
    mock.timers.tick(6000);
  }
});

test('Count & Pop stop() during the show phase cancels the hide and speech', () => {
  const { container, handle } = startSubitise();
  const spokenBefore = spoken.length;
  handle.stop();
  mock.timers.tick(5000);
  assert.equal(findAll(container, 'block-stack').length, 1);
  assert.equal(spoken.length, spokenBefore);
});

function eatBlocks(container) {
  const take = Number(/Take away (\d+)/.exec(findAll(container, 'cp-prompt')[0].textContent)[1]);
  findAll(container, 'block').slice(0, take).forEach((b) => {
    b.fire('click');
    mock.timers.tick(400);
  });
  return take;
}

test('Take away speaks each block as a running count and then the sentence', () => {
  const container = makeContainer();
  takeAway.play(container, 3, () => {});
  const take = eatBlocks(container);
  const n = Number(findAll(container, 'block-numeral')[0].textContent);
  assert.equal(findAll(container, 'ta-equation')[0].textContent.endsWith(`is ${n}`), true);
  assert.ok(spoken.some((t) => /take away .* is /.test(t)));
  assert.equal(take >= 1, true);
});

test('Take away stop() prevents the next round, onDone and speech', () => {
  const container = makeContainer();
  let done = 0;
  const handle = takeAway.play(container, 1, () => { done += 1; });
  eatBlocks(container);
  const spokenBefore = spoken.length;
  const prompt = findAll(container, 'cp-prompt')[0];
  const before = prompt.textContent;
  assert.deepEqual(handle.stop(), { correct: 1, total: 1, stars: 1 });
  mock.timers.tick(5000);
  assert.equal(done, 0);
  assert.equal(prompt.textContent, before);
  assert.equal(spoken.length, spokenBefore);
});

test('Take away finishes once with every star, and nothing fires after it', () => {
  const container = makeContainer();
  const results = [];
  takeAway.play(container, 1, (r) => results.push(r));
  for (let i = 0; i < 6; i += 1) {
    eatBlocks(container);
    mock.timers.tick(6000);
  }
  mock.timers.tick(10000);
  assert.deepEqual(results, [{ correct: 6, total: 6, stars: 6 }]);
});

test('Take away: leftover blocks are not buttons after the round is solved, tapping them changes nothing', () => {
  const container = makeContainer();
  const results = [];
  takeAway.play(container, 1, (r) => results.push(r));
  for (let i = 0; i < 6; i += 1) {
    eatBlocks(container);
    const leftovers = findAll(container, 'block');
    assert.ok(leftovers.length >= 1 && leftovers.every((b) => b.tag === 'span'), 'display only');
    leftovers.forEach((b) => b.fire('click'));
    assert.ok(!spoken.some((t) => /^Just /.test(t)));
    mock.timers.tick(6000);
  }
  assert.deepEqual(results, [{ correct: 6, total: 6, stars: 6 }]);
});

test('Take away speaks the last eaten block number together with the sentence', () => {
  const container = makeContainer();
  takeAway.play(container, 3, () => {});
  const take = eatBlocks(container);
  const words = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  assert.ok(spoken.some((t) => t.startsWith(`${words[take]}. `) && /take away .* is /.test(t)), spoken.join(' | '));
});

const tapNode = (node) => {
  node.fire('click');
  mock.timers.tick(400);
};

function pickTower(container, right) {
  const towers = findAll(container, 'mm-tower');
  const counts = towers.map((t) => Number(findAll(t, 'block-stack')[0].dataset.count));
  const more = /more/.test(findAll(container, 'cp-prompt')[0].textContent);
  const best = more ? Math.max(...counts) : Math.min(...counts);
  const index = counts.indexOf(best);
  return towers[right ? index : 1 - index];
}

test('Tall Towers: the right tower scores a star; two wrong taps highlight the right tower and the round is not first-try', () => {
  const container = makeContainer();
  const results = [];
  const handle = moreLess.play(container, 3, (r) => results.push(r));
  const bigQuestion = findAll(container, 'cp-prompt')[0].textContent;
  assert.ok(/more|fewer/.test(bigQuestion));
  assert.equal(findAll(container, 'mm-same').length, 0, 'no Same button below level 8');
  tapNode(pickTower(container, false));
  assert.equal(findAll(container, 'hint').length, 0);
  tapNode(pickTower(container, false));
  const right = pickTower(container, true);
  assert.ok(right.classList.contains('hint'));
  tapNode(right);
  assert.equal(handle.stop().stars, 1);
  mock.timers.tick(5000);
  assert.equal(results.length, 0);
});

test('Tall Towers finishes once with first-try rounds counted, then nothing fires', () => {
  const container = makeContainer();
  const results = [];
  moreLess.play(container, 1, (r) => results.push(r));
  for (let i = 0; i < 6; i += 1) {
    if (i === 0) tapNode(pickTower(container, false));
    tapNode(pickTower(container, true));
    mock.timers.tick(6000);
  }
  mock.timers.tick(10000);
  assert.deepEqual(results, [{ correct: 5, total: 6, stars: 6 }]);
});

test('Tall Towers offers a Same button from level 8, and Same is right for equal towers', () => {
  mock.method(Math, 'random', () => 0.1);
  try {
    const container = makeContainer();
    const results = [];
    moreLess.play(container, 8, (r) => results.push(r));
    for (let i = 0; i < 6; i += 1) {
      assert.equal(findAll(container, 'mm-same').length, 1);
      const counts = findAll(container, 'mm-tower').map((t) => findAll(t, 'block-stack')[0].dataset.count);
      assert.equal(counts[0], counts[1]);
      if (i === 0) tapNode(findAll(container, 'mm-tower')[0]);
      tapNode(findAll(container, 'mm-same')[0]);
      mock.timers.tick(6000);
    }
    assert.deepEqual(results, [{ correct: 5, total: 6, stars: 6 }]);
  } finally {
    Math.random.mock.restore();
  }
});

const activeCar = (container) => findAll(container, 'nt-active')[0];
const builtCount = (container) => findAll(activeCar(container), 'block').length;

function buildCar(container) {
  while (activeCar(container)) {
    const need = Number(activeCar(container).dataset.need);
    for (let i = 0; i < need; i += 1) tapNode(findAll(container, 'nt-tray')[0]);
    tapNode(findAll(container, 'nt-done')[0]);
  }
}

test('Number Train counts each block aloud, completes the car on Done and speaks the whole train', () => {
  const container = makeContainer();
  numberTrain.play(container, 3, () => {});
  const need = Number(/\d+/.exec(findAll(container, 'nt-goal')[0].textContent)[0]);
  for (let i = 1; i <= need; i += 1) {
    tapNode(findAll(container, 'nt-tray')[0]);
    assert.equal(builtCount(container), i);
    assert.equal(spoken[spoken.length - 1], ['', 'one', 'two', 'three', 'four', 'five', 'six'][i]);
  }
  tapNode(findAll(container, 'nt-done')[0]);
  assert.equal(findAll(container, 'nt-active').length, 0);
  assert.ok(spoken.some((t) => /^The train counts/.test(t)));
});

test('Number Train: a wrong Done never fails, blocks tap off, and two misses show the number and highlight the car', () => {
  const container = makeContainer();
  numberTrain.play(container, 5, () => {});
  tapNode(findAll(container, 'nt-done')[0]);
  assert.equal(findAll(container, 'hint').length, 0, 'Done with no blocks is a gentle nudge, not a miss');
  assert.ok(findAll(container, 'nt-goal')[0].textContent.includes('?'));
  const need = Number(activeCar(container).dataset.need);
  const wrong = need === 2 ? 3 : 2;
  while (builtCount(container) < wrong) tapNode(findAll(container, 'nt-tray')[0]);
  tapNode(findAll(container, 'nt-done')[0]);
  assert.equal(findAll(container, 'hint').length, 0);
  tapNode(findAll(container, 'nt-tray')[0]);
  assert.ok(findAll(activeCar(container), 'block').every((b) => b.tag === 'span'), 'the block display is not interactive');
  tapNode(findAll(container, 'nt-remove')[0]);
  assert.equal(builtCount(container), wrong);
  tapNode(findAll(container, 'nt-done')[0]);
  assert.equal(findAll(container, 'hint').length, 1);
  assert.ok(findAll(container, 'nt-goal')[0].textContent.includes(String(need)));
});

test('Number Train stop() prevents the next round, onDone and speech', () => {
  const container = makeContainer();
  let done = 0;
  const handle = numberTrain.play(container, 1, () => { done += 1; });
  buildCar(container);
  const spokenBefore = spoken.length;
  assert.deepEqual(handle.stop(), { correct: 1, total: 1, stars: 1 });
  mock.timers.tick(5000);
  assert.equal(done, 0);
  assert.equal(spoken.length, spokenBefore);
});

test('Number Train finishes once with every star, and nothing fires after it', () => {
  const container = makeContainer();
  const results = [];
  numberTrain.play(container, 1, (r) => results.push(r));
  for (let i = 0; i < 6; i += 1) {
    buildCar(container);
    mock.timers.tick(6000);
  }
  mock.timers.tick(10000);
  assert.deepEqual(results, [{ correct: 6, total: 6, stars: 6 }]);
});

const wpTokens = (container) => findAll(container, 'wp-token');
const wpAnswer = (container) => Number(findAll(container, 'block-stack')[0].dataset.count);
const wpPick = (container, right) => wpTokens(container).find((t) => (Number(t.dataset.value) === wpAnswer(container)) === right);

function wpRound(container, { stumble = false } = {}) {
  const join = findAll(container, 'wp-join')[0];
  if (join) tapNode(join);
  else {
    const take = Number(/Tap (\d+)/.exec(findAll(container, 'cp-prompt')[0].textContent)[1]);
    findAll(container, 'block').slice(0, take).forEach(tapNode);
    mock.timers.tick(700);
  }
  if (stumble) tapNode(wpPick(container, false));
  tapNode(wpPick(container, true));
  mock.timers.tick(6000);
}

test('Dino Stories speaks the exact printed story, joins the stacks with a count aloud, then asks for the total', () => {
  const container = makeContainer();
  wordProblem.play(container, 1, () => {});
  const story = findAll(container, 'cp-prompt')[0].textContent;
  assert.equal(spoken[spoken.length - 1], story);
  const stacks = findAll(container, 'block-stack');
  assert.equal(stacks.length, 2);
  const [a, b] = stacks.map((s) => Number(s.dataset.count));
  assert.equal(findAll(container, 'wp-token').length, 0, 'no tokens before the stacks are joined');
  tapNode(findAll(container, 'wp-join')[0]);
  assert.equal(findAll(container, 'block-stack').length, 1);
  assert.equal(wpAnswer(container), a + b);
  const words = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  assert.ok(spoken.includes(words.slice(1, a + b + 1).join(', ')));
  assert.equal(findAll(container, 'wp-join').length, 0);
  assert.equal(wpTokens(container).length, 3);
  mock.timers.tick(6000);
  assert.equal(spoken[spoken.length - 1], findAll(container, 'cp-prompt')[0].textContent);
});

test('Dino Stories subtract: tapped blocks are eaten with a running count, then the left-over stack is counted', () => {
  const container = makeContainer();
  wordProblem.play(container, 4, () => {});
  assert.equal(findAll(container, 'wp-join').length, 0);
  const prompt = findAll(container, 'cp-prompt')[0].textContent;
  const take = Number(/Tap (\d+)/.exec(prompt)[1]);
  const start = Number(findAll(container, 'block-stack')[0].dataset.count);
  findAll(container, 'block').slice(0, take).forEach((b, i) => {
    assert.equal(wpTokens(container).length, 0);
    tapNode(b);
    assert.equal(spoken[spoken.length - 1], ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][i + 1]);
  });
  assert.equal(wpTokens(container).length, 0, 'the last number is heard before the left-over count starts');
  mock.timers.tick(700);
  assert.equal(wpAnswer(container), start - take);
  assert.equal(findAll(container, 'block').length, start - take);
  assert.equal(wpTokens(container).length, 3);
});

test('Dino Stories: a wrong token never fails, two misses highlight the right token, and the round is not first-try', () => {
  const container = makeContainer();
  const results = [];
  const handle = wordProblem.play(container, 1, (r) => results.push(r));
  tapNode(findAll(container, 'wp-join')[0]);
  tapNode(wpPick(container, false));
  assert.equal(findAll(container, 'hint').length, 0);
  const wrong = wpTokens(container).filter((t) => Number(t.dataset.value) !== wpAnswer(container));
  tapNode(wrong[1]);
  assert.ok(wpPick(container, true).classList.contains('hint'));
  tapNode(wpPick(container, true));
  assert.equal(handle.stop().stars, 1);
  mock.timers.tick(5000);
  assert.equal(results.length, 0);
});

test('Dino Stories finishes once with first-try rounds counted, then nothing fires', () => {
  const container = makeContainer();
  const results = [];
  wordProblem.play(container, 6, (r) => results.push(r));
  wpRound(container, { stumble: true });
  for (let i = 1; i < 6; i += 1) wpRound(container);
  mock.timers.tick(10000);
  assert.deepEqual(results, [{ correct: 5, total: 6, stars: 6 }]);
});

test('Dino Stories stop() prevents the next round, onDone and speech', () => {
  const container = makeContainer();
  let done = 0;
  const handle = wordProblem.play(container, 1, () => { done += 1; });
  tapNode(findAll(container, 'wp-join')[0]);
  tapNode(wpPick(container, true));
  const spokenBefore = spoken.length;
  assert.deepEqual(handle.stop(), { correct: 1, total: 1, stars: 1 });
  mock.timers.tick(5000);
  assert.equal(done, 0);
  assert.equal(spoken.length, spokenBefore);
});

test('the next round waits for the closing sentence to finish, by its length', () => {
  const cases = [
    ['Number Train', (c) => numberTrain.play(c, 6, () => {}), buildCar],
    ['Take away', (c) => takeAway.play(c, 10, () => {}), eatBlocks],
  ];
  for (const [name, start, solve] of cases) {
    spoken.length = 0;
    const container = makeContainer();
    const handle = start(container);
    solve(container);
    const closing = spoken[spoken.length - 1];
    const delay = closingDelay(closing);
    assert.ok(delay > 1200, `${name} sentence "${closing}" is long enough to matter`);
    const before = spoken.length;
    mock.timers.tick(delay - 400 - 1);
    assert.equal(spoken.length, before, `${name} waits`);
    mock.timers.tick(1);
    assert.ok(spoken.length > before, `${name} moves on after the sentence`);
    handle.stop();
  }
});

test('Number Train: one large "remove one" button takes a block back, and is off when there is nothing to remove', () => {
  const container = makeContainer();
  numberTrain.play(container, 3, () => {});
  const remove = findAll(container, 'nt-remove')[0];
  assert.equal(findAll(container, 'nt-remove').length, 1);
  assert.equal(remove.tag, 'button');
  assert.equal(remove.attrs['aria-label'], 'Remove one block');
  assert.equal(remove.disabled, true);
  tapNode(findAll(container, 'nt-tray')[0]);
  tapNode(findAll(container, 'nt-tray')[0]);
  assert.equal(remove.disabled, false);
  tapNode(remove);
  assert.equal(builtCount(container), 1);
  assert.equal(spoken[spoken.length - 1], 'one');
  tapNode(remove);
  assert.equal(builtCount(container), 0);
  assert.equal(remove.disabled, true);
});

test('Number Train: styles give the remove button an 88px target and no block button remains in the car', async () => {
  const { readFile } = await import('node:fs/promises');
  const css = await readFile(new URL('../styles-m2.css', import.meta.url), 'utf8');
  assert.match(css, /\.nt-remove[^{]*\{[^}]*min-width:\s*88px[^}]*min-height:\s*88px/);
  assert.doesNotMatch(css, /\.nt-train button\.block/);
});
