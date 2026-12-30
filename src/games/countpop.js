import { createTracker } from '../difficulty.js';
import { cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import {
  ROUNDS, numberWord, randInt, createTapLock, el, createStarBar, chime, showStarBurst, createLifecycle, closingDelay,
} from './common.js';
import { renderStack, countAloud } from './blocks.js';

// A plain pause to look at the stack: nothing counts down on screen.
const SHOW_MS = 1500;
const SUBITISE_FROM = 5;
const SUBITISE_MAX = 10;

export function maxTarget(level) {
  if (level <= 6) return Math.min(level + 2, 10);
  return Math.min(20, Math.round(10 + (level - 6) * 2.5));
}

// Three distinct numerals within 1..SUBITISE_MAX that include the target, sorted so the answer's place is not fixed.
function subitiseOptions(target, rng) {
  const near = [];
  for (let n = Math.max(1, target - 2); n <= Math.min(SUBITISE_MAX, target + 2); n += 1) if (n !== target) near.push(n);
  const options = [target];
  while (options.length < 3) options.push(near.splice(randInt(rng, 0, near.length - 1), 1)[0]);
  return options.sort((a, b) => a - b);
}

export function makeRound(level, rng, index = 0) {
  const subitise = level >= SUBITISE_FROM && index % 2 === 1;
  const target = randInt(rng, 1, subitise ? Math.min(maxTarget(level), SUBITISE_MAX) : maxTarget(level));
  if (!subitise) return { target, mode: 'build' };
  return { target, mode: 'subitise', options: subitiseOptions(target, rng) };
}

export function play(container, level, onDone, armor = 'training') {
  const tracker = createTracker(level, 1, 10);
  const tryTap = createTapLock();
  let round = 0;
  let stars = 0;
  let correct = 0;
  const life = createLifecycle();

  container.innerHTML = '';
  const root = el('div', 'game countpop');
  const stage = el('div', 'game-stage cp-stage');
  const bar = createStarBar(ROUNDS);
  const prompt = el('div', 'cp-prompt');
  const board = el('div', 'cp-board');
  const controls = el('div', 'cp-controls');
  const robot = el('div', 'cp-robot');
  stage.append(prompt, board, controls, robot);
  root.append(bar.bar, stage);
  container.append(root);

  function finishRound(slipped, spoken) {
    stars += 1;
    round += 1;
    if (!slipped) correct += 1;
    tracker.record(!slipped);
    bar.fill(stars);
    chime();
    showStarBurst(stage);
    robot.innerHTML = renderRobot(armor, 'correct');
    life.say(spoken);
    life.later(next, closingDelay(spoken));
  }

  function buildRound(target) {
    let count = 0;
    const ask = `Let's build ${target}!`;
    prompt.textContent = ask;
    life.say(ask);

    function show() {
      board.innerHTML = '';
      board.append(renderStack(count));
    }
    const tray = el('button', 'cp-tray', '+ Block');
    tray.type = 'button';
    tray.setAttribute('aria-label', 'Add a block');
    tray.addEventListener('click', () => {
      if (life.finished || count >= target || !tryTap()) return;
      count += 1;
      show();
      if (count < target) {
        countAloud(count, life.say);
        return;
      }
      controls.innerHTML = '';
      finishRound(false, `${numberWord(count)}. Great job!`);
    });
    controls.append(tray);
    show();
  }

  function subitiseRound(target, options) {
    let misses = 0;
    let busy = false;
    const ask = 'Quick look! How many blocks?';
    prompt.textContent = ask;

    function lookAt(then) {
      controls.innerHTML = '';
      board.innerHTML = '';
      board.append(renderStack(target, { numeral: false }));
      life.later(then, SHOW_MS);
    }
    function answer() {
      board.innerHTML = '';
      board.append(el('div', 'cp-cover', '?'));
      controls.innerHTML = '';
      const tokens = el('div', 'cp-tokens');
      const nodes = options.map((value) => {
        const token = el('button', 'cp-token', String(value));
        token.type = 'button';
        token.dataset.value = String(value);
        token.addEventListener('click', () => choose(value, token, nodes, look));
        tokens.append(token);
        return token;
      });
      const look = el('button', 'cp-look', 'Look again');
      look.type = 'button';
      look.addEventListener('click', () => {
        if (busy || life.finished || !tryTap()) return;
        life.say('Look again!');
        lookAt(answer);
      });
      controls.append(tokens, look);
    }
    function choose(value, token, nodes, look) {
      if (busy || life.finished || !tryTap()) return;
      if (value === target) {
        busy = true;
        token.classList.add('correct');
        board.innerHTML = '';
        board.append(renderStack(target));
        finishRound(misses > 0, `${numberWord(target)}! Great job!`);
        return;
      }
      misses += 1;
      token.classList.add('wrong');
      life.say(`Try again. ${ask}`);
      life.later(() => token.classList.remove('wrong'), 500);
      if (misses >= 2) {
        nodes.find((n) => n.dataset.value === String(target)).classList.add('hint');
        look.disabled = true;
        board.innerHTML = '';
        board.append(renderStack(target, { numeral: false }));
        life.say(`It is ${numberWord(target)}`);
      }
    }

    life.say(ask);
    lookAt(() => {
      life.say('How many blocks did you see?');
      answer();
    });
  }

  function startRound() {
    const r = makeRound(tracker.level(), Math.random, round);
    robot.innerHTML = renderRobot(armor, 'question');
    controls.innerHTML = '';
    board.innerHTML = '';
    if (r.mode === 'build') buildRound(r.target);
    else subitiseRound(r.target, r.options);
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
