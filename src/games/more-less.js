import { createTracker } from '../difficulty.js';
import { cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import {
  ROUNDS, numberWord, randInt, createTapLock, el, createStarBar, chime, showStarBurst, createLifecycle, closingDelay,
} from './common.js';
import { renderStack } from './blocks.js';


export const maxValue = (level) => (level <= 3 ? 6 : level <= 6 ? 8 : 10);
export const minDiff = (level) => (level <= 2 ? 3 : level <= 5 ? 2 : 1);
// Equal towers need a "Same" answer, which only older children get.
export const sameAllowed = (level) => level >= 8;

export function makeRound(level, rng, index = 0) {
  const max = maxValue(level);
  const equal = sameAllowed(level) && rng() < 0.25;
  const a = randInt(rng, 1, max);
  let b = a;
  if (!equal) {
    const far = Array.from({ length: max }, (_, i) => i + 1).filter((v) => Math.abs(v - a) >= minDiff(level));
    b = far[randInt(rng, 0, far.length - 1)];
  }
  const ask = index % 2 === 0 ? 'more' : 'fewer';
  let answer = 'same';
  if (a !== b) answer = (ask === 'more') === (a > b) ? 'left' : 'right';
  return { a, b, ask, answer };
}

export function play(container, level, onDone, armor = 'training') {
  const tracker = createTracker(level, 1, 10);
  const tryTap = createTapLock();
  const life = createLifecycle();
  let round = 0;
  let stars = 0;
  let correct = 0;

  container.innerHTML = '';
  const root = el('div', 'game more-less');
  const stage = el('div', 'game-stage mm-stage');
  const bar = createStarBar(ROUNDS);
  const prompt = el('div', 'cp-prompt');
  const board = el('div', 'mm-board');
  const robot = el('div', 'mm-robot');
  stage.append(prompt, board, robot);
  root.append(bar.bar, stage);
  container.append(root);

  function startRound() {
    const lvl = tracker.level();
    const r = makeRound(lvl, Math.random, round);
    let busy = false;
    let misses = 0;

    const ask = `Which tower has ${r.ask} blocks?`;
    prompt.textContent = ask;
    robot.innerHTML = renderRobot(armor, 'question');
    life.say(ask);
    board.innerHTML = '';

    const choices = [];
    function choose(side, node) {
      if (busy || life.finished || !tryTap()) return;
      if (side === r.answer) {
        busy = true;
        stars += 1;
        round += 1;
        if (misses === 0) correct += 1;
        tracker.record(misses === 0);
        node.classList.add('correct');
        bar.fill(stars);
        chime();
        showStarBurst(stage);
        robot.innerHTML = renderRobot(armor, 'correct');
        const [big, small] = r.a > r.b ? [r.a, r.b] : [r.b, r.a];
        const closing = r.answer === 'same'
          ? `Same! Both have ${numberWord(r.a)}`
          : `${numberWord(r.ask === 'more' ? big : small)} is ${r.ask} than ${numberWord(r.ask === 'more' ? small : big)}`;
        life.say(closing);
        life.later(next, closingDelay(closing));
        return;
      }
      misses += 1;
      node.classList.add('wrong');
      life.say(`Try again. ${ask}`);
      life.later(() => node.classList.remove('wrong'), 500);
      if (misses >= 2) choices.find((c) => c.side === r.answer).node.classList.add('hint');
    }
    function addChoice(side, node) {
      node.addEventListener('click', () => choose(side, node));
      choices.push({ side, node });
      board.append(node);
    }

    [['left', r.a], ['right', r.b]].forEach(([side, n]) => {
      const tower = el('button', 'mm-tower');
      tower.type = 'button';
      tower.setAttribute('aria-label', `${n} blocks`);
      tower.append(renderStack(n));
      addChoice(side, tower);
    });
    if (sameAllowed(lvl)) {
      const same = el('button', 'mm-same', 'Same');
      same.type = 'button';
      same.setAttribute('aria-label', 'Same number of blocks');
      addChoice('same', same);
    }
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
