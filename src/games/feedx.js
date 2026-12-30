import { createTracker } from '../difficulty.js';
import { cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import {
  ROUNDS, numberWord, randInt, createTapLock, el, createStarBar, chime, showStarBurst, createLifecycle, closingDelay,
} from './common.js';
import { renderStack, countAloud, blockColour, NUMERAL_COLOUR } from './blocks.js';

const MISSING_FROM = 5;

export function maxSum(level) {
  return level >= 6 ? 10 : Math.min(10, 3 + level);
}

// From level 5 every second round hides one part ("5 is 2 and ...?"); the missing part is at least one.
export function makeRound(level, rng, index = 0) {
  const top = maxSum(level);
  const maxB = level >= 6 ? top - 1 : level - 1;
  const missing = level >= MISSING_FROM && index % 2 === 1;
  const b = randInt(rng, missing ? 1 : 0, maxB);
  const a = randInt(rng, 1, top - b);
  return { a, b, answer: a + b, mode: missing ? 'missing' : 'join', target: missing ? b : a + b };
}

export function makeChoices(answer, rng) {
  const pool = [];
  for (let n = Math.max(1, answer - 2); n <= Math.min(10, answer + 2); n += 1) {
    if (n !== answer) pool.push(n);
  }
  const picked = [];
  while (picked.length < 2) picked.push(pool.splice(randInt(rng, 0, pool.length - 1), 1)[0]);
  const choices = [answer, ...picked];
  for (let i = choices.length - 1; i > 0; i -= 1) {
    const j = randInt(rng, 0, i);
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return choices;
}

export function play(container, level, onDone, armor = 'training') {
  const tracker = createTracker(level, 1, 10);
  const tryTap = createTapLock();
  let round = 0;
  let stars = 0;
  let correct = 0;
  const life = createLifecycle();

  container.innerHTML = '';
  const root = el('div', 'game feedx');
  const stage = el('div', 'game-stage cp-stage');
  const bar = createStarBar(ROUNDS);
  const prompt = el('div', 'cp-prompt fx-prompt');
  const board = el('div', 'cp-board');
  const controls = el('div', 'cp-controls');
  const tokens = el('div', 'cp-tokens');
  const robot = el('div', 'fx-robot');
  stage.append(prompt, board, controls, tokens, robot);
  root.append(bar.bar, stage);
  container.append(root);

  function startRound() {
    const r = makeRound(tracker.level(), Math.random, round);
    const choices = makeChoices(r.target, Math.random);
    const nodes = [];
    let misses = 0;
    let solved = false;
    let spokenPrompt;

    const pair = (second) => {
      const row = el('div', 'wp-pair');
      row.append(renderStack(r.a), el('span', 'wp-plus', '+'), second);
      return row;
    };
    const show = (...nodesToShow) => {
      board.innerHTML = '';
      board.append(...nodesToShow);
    };
    const button = (cls, text, onTap) => {
      const b = el('button', cls, text);
      b.type = 'button';
      b.addEventListener('click', () => { if (!life.finished && tryTap()) onTap(); });
      return b;
    };

    function pick(value, node) {
      if (solved || life.finished || !tryTap()) return;
      if (value === r.target) {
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
        controls.innerHTML = '';
        if (r.b > 0) show(pair(renderStack(r.b)));
        else show(renderStack(r.answer));
        const closing = r.b > 0 ? `${numberWord(r.a)} and ${numberWord(r.b)} make ${numberWord(r.answer)}` : `${numberWord(r.answer)}. Great job!`;
        life.say(closing);
        life.later(next, closingDelay(closing));
        return;
      }
      misses += 1;
      node.classList.add('wrong');
      life.say(`Try again! ${spokenPrompt}`);
      life.later(() => node.classList.remove('wrong'), 500);
      if (misses >= 2) nodes.find((n) => Number(n.dataset.value) === r.target).classList.add('hint');
    }

    function showTokens() {
      choices.forEach((value) => {
        const token = el('button', 'cp-token fx-token', String(value));
        token.type = 'button';
        token.dataset.value = String(value);
        token.style.background = blockColour(value);
        token.style.color = NUMERAL_COLOUR;
        token.setAttribute('aria-label', String(value));
        token.addEventListener('click', () => pick(value, token));
        nodes.push(token);
        tokens.append(token);
      });
    }

    // The count is spoken first; the question follows so the new speech does not cut it off.
    function joined() {
      show(renderStack(r.answer, { numeral: false }));
      countAloud(r.answer, life.say, 1);
      controls.innerHTML = '';
      controls.append(button('cp-look fx-split', 'Split', () => { apart(); }));
      if (nodes.length === 0) {
        showTokens();
        life.later(() => { if (!solved) life.say(spokenPrompt); }, 500 * r.answer + 600);
      }
    }
    function apart() {
      show(pair(renderStack(r.b)));
      controls.innerHTML = '';
      controls.append(button('cp-tray fx-join', 'Join', joined));
    }

    robot.innerHTML = renderRobot(armor, 'question');
    controls.innerHTML = '';
    tokens.innerHTML = '';
    if (r.mode === 'missing') {
      prompt.textContent = `${r.answer} is ${r.a} and ...?`;
      spokenPrompt = `${numberWord(r.answer)} is ${numberWord(r.a)} and how many more?`;
      show(pair(el('div', 'cp-cover fx-cover', '?')));
      showTokens();
    } else if (r.b > 0) {
      prompt.textContent = `${r.a} and ${r.b}, how many?`;
      spokenPrompt = `${numberWord(r.a)} and ${numberWord(r.b)}, how many?`;
      apart();
    } else {
      prompt.textContent = 'How many blocks?';
      spokenPrompt = prompt.textContent;
      show(renderStack(r.answer, { numeral: false }));
      countAloud(r.answer, life.say, 1);
      showTokens();
    }
    if (r.b > 0 || r.mode === 'missing') life.say(spokenPrompt);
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
