import { createTracker } from '../difficulty.js';
import { cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import {
  ROUNDS, randInt, createTapLock, el, createStarBar, chime, showStarBurst, createLifecycle, closingDelay,
} from './common.js';
import { renderStack, countAloud, blockColour, NUMERAL_COLOUR } from './blocks.js';

export const ITEMS = [
  { emoji: '🍎', one: 'apple', many: 'apples' },
  { emoji: '🍌', one: 'banana', many: 'bananas' },
  { emoji: '🥚', one: 'egg', many: 'eggs' },
  { emoji: '🍪', one: 'cookie', many: 'cookies' },
  { emoji: '🥕', one: 'carrot', many: 'carrots' },
  { emoji: '🍊', one: 'orange', many: 'oranges' },
];

export const maxTotal = (level) => (level <= 2 ? 5 : level <= 5 ? 8 : 10);
export const noun = (n, item) => (n === 1 ? item.one : item.many);

function pickOptions(answer, rng) {
  const near = [answer - 2, answer - 1, answer + 1, answer + 2].filter((v) => v >= 1 && v <= 10);
  const first = near.splice(randInt(rng, 0, near.length - 1), 1)[0];
  const second = near[randInt(rng, 0, near.length - 1)];
  return [answer, first, second].sort((x, y) => x - y);
}

// Levels 1-3 join, 4-5 take away, 6+ mix both; totals never pass maxTotal(level) and never go below one.
export function makeRound(level, rng) {
  const max = maxTotal(level);
  const kind = level <= 3 ? 'add' : level <= 5 ? 'sub' : rng() < 0.5 ? 'add' : 'sub';
  const item = ITEMS[randInt(rng, 0, ITEMS.length - 1)];
  let a;
  let b;
  let answer;
  if (kind === 'add') {
    a = randInt(rng, 1, max - 1);
    b = randInt(rng, 1, max - a);
    answer = a + b;
  } else {
    a = randInt(rng, 2, max);
    b = randInt(rng, 1, a - 1);
    answer = a - b;
  }
  const na = `${a} ${noun(a, item)}`;
  const nb = `${b} ${noun(b, item)}`;
  return kind === 'add'
    ? {
      kind, a, b, answer, item, options: pickOptions(answer, rng),
      story: `Dino has ${na}. A friend gives Dino ${nb}. Put them together!`,
      question: `How many ${item.many} are there now?`,
      result: `${a} and ${b} make ${answer}`,
    }
    : {
      kind, a, b, answer, item, options: pickOptions(answer, rng),
      story: `Dino has ${na}. Dino eats ${nb}. Tap ${nb} to take ${b === 1 ? 'it' : 'them'} away!`,
      question: `How many ${item.many} are left?`,
      result: `${a} take away ${b} is ${answer}`,
    };
}

export function play(container, level, onDone, armor = 'training') {
  const tracker = createTracker(level, 1, 10);
  const tryTap = createTapLock();
  const life = createLifecycle();
  let round = 0;
  let stars = 0;
  let correct = 0;

  container.innerHTML = '';
  const root = el('div', 'game word-problem');
  const stage = el('div', 'game-stage wp-stage');
  const bar = createStarBar(ROUNDS);
  const prompt = el('div', 'cp-prompt');
  const equation = el('div', 'ta-equation');
  const board = el('div', 'wp-board');
  const controls = el('div', 'wp-controls');
  const tokens = el('div', 'wp-tokens');
  const robot = el('div', 'ta-robot');
  stage.append(prompt, equation, board, controls, tokens, robot);
  root.append(bar.bar, stage);
  container.append(root);

  function startRound() {
    const r = makeRound(tracker.level(), Math.random);
    const glyph = r.item.emoji;
    const unit = [r.item.one, r.item.many];
    let misses = 0;
    let solved = false;
    let eaten = 0;
    const choices = [];

    prompt.textContent = r.story;
    equation.textContent = '';
    robot.innerHTML = renderRobot(armor, 'question');
    board.innerHTML = '';
    controls.innerHTML = '';
    tokens.innerHTML = '';
    life.say(r.story);

    function pick(value, node) {
      if (solved || life.finished || !tryTap()) return;
      if (value === r.answer) {
        solved = true;
        stars += 1;
        round += 1;
        if (misses === 0) correct += 1;
        tracker.record(misses === 0);
        node.classList.add('correct');
        bar.fill(stars);
        chime();
        showStarBurst(stage);
        robot.innerHTML = renderRobot(armor, 'correct');
        equation.textContent = r.result;
        life.say(r.result);
        life.later(next, closingDelay(r.result));
        return;
      }
      misses += 1;
      node.classList.add('wrong');
      life.say(`Try again. ${r.question}`);
      life.later(() => node.classList.remove('wrong'), 500);
      if (misses >= 2) choices.find((c) => c.value === r.answer).node.classList.add('hint');
    }

    // The count is spoken first; the question follows so the new speech does not cut it off.
    function askTotal() {
      board.innerHTML = '';
      controls.innerHTML = '';
      board.append(renderStack(r.answer, { glyph, unit, numeral: false }));
      countAloud(r.answer, life.say, 1);
      prompt.textContent = r.question;
      life.later(() => { if (!solved) life.say(r.question); }, 500 * r.answer + 600);
      r.options.forEach((value) => {
        const token = el('button', 'wp-token', String(value));
        token.type = 'button';
        token.dataset.value = String(value);
        token.style.background = blockColour(value);
        token.style.color = NUMERAL_COLOUR;
        token.setAttribute('aria-label', String(value));
        token.addEventListener('click', () => pick(value, token));
        choices.push({ value, node: token });
        tokens.append(token);
      });
    }

    if (r.kind === 'add') {
      const row = el('div', 'wp-pair');
      row.append(renderStack(r.a, { glyph, unit }), el('span', 'wp-plus', '+'), renderStack(r.b, { glyph, unit }));
      board.append(row);
      const join = el('button', 'wp-join', 'Put together');
      join.type = 'button';
      join.addEventListener('click', () => {
        if (life.finished || !tryTap()) return;
        askTotal();
      });
      controls.append(join);
      return;
    }
    board.append(renderStack(r.a, {
      glyph,
      unit,
      onCube: (index, cube) => {
        if (life.finished || eaten >= r.b || !tryTap()) return;
        cube.classList.add('eaten');
        cube.disabled = true;
        eaten += 1;
        countAloud(eaten, life.say);
        // The last block's number is heard before the count of what is left starts.
        if (eaten >= r.b) life.later(askTotal, 700);
      },
    }));
  }

  function next() {
    if (life.finished) return;
    if (round >= ROUNDS) {
      life.stop();
      onDone({ correct, total: ROUNDS, stars });
      return;
    }
    startRound();
  }

  startRound();

  return {
    stop() {
      life.stop();
      cancelSpeech();
      return { correct, total: round, stars };
    },
  };
}
