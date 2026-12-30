import { createTracker } from '../difficulty.js';
import { cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import {
  ROUNDS, numberWord, randInt, createTapLock, el, createStarBar, chime, showStarBurst, createLifecycle, closingDelay,
} from './common.js';
import { renderStack, countAloud } from './blocks.js';

const TRAY_LIMIT = 20;

// Level 10 keeps one gap and numbers to twelve so a round never needs more than twelve block taps.
export const maxNumber = (level) => (level <= 3 ? 6 : level <= 6 ? 8 : level <= 9 ? 10 : 12);
export const gapSize = (level) => (level <= 3 || level >= 10 ? 1 : 2);
// Young children see the missing car's numeral; older ones read it off the neighbouring cars.
export const numeralHint = (level) => level <= 3;

export function makeRound(level, rng) {
  const length = Math.min(randInt(rng, 5, 6), maxNumber(level));
  const gap = level <= 3 ? 1 : level <= 6 ? randInt(rng, 1, 2) : gapSize(level);
  const start = randInt(rng, 1, maxNumber(level) - length + 1);
  const dir = level >= 7 && rng() < 0.5 ? 'down' : 'up';
  const up = Array.from({ length }, (_, i) => start + i);
  const cars = dir === 'down' ? up.reverse() : up;
  // The first and last cars stay, so the child always has a car on each side to count from.
  const first = randInt(rng, 1, length - 1 - gap);
  const missing = Array.from({ length: gap }, (_, i) => first + i);
  return { cars, missing, dir };
}

export function play(container, level, onDone, armor = 'training') {
  const tracker = createTracker(level, 1, 10);
  const tryTap = createTapLock();
  const life = createLifecycle();
  let round = 0;
  let stars = 0;
  let correct = 0;

  container.innerHTML = '';
  const root = el('div', 'game number-train');
  const stage = el('div', 'game-stage nt-stage');
  const bar = createStarBar(ROUNDS);
  const prompt = el('div', 'cp-prompt');
  const train = el('div', 'nt-train');
  const controls = el('div', 'nt-controls');
  const tray = el('button', 'nt-tray', '+ Block');
  const remove = el('button', 'nt-remove', '− Remove one');
  const done = el('button', 'nt-done', 'Done');
  const robot = el('div', 'nt-robot');
  tray.type = 'button';
  tray.setAttribute('aria-label', 'Add a block');
  remove.type = 'button';
  remove.setAttribute('aria-label', 'Remove one block');
  remove.disabled = true;
  done.type = 'button';
  const act = { tray() {}, remove() {}, done() {} };
  tray.addEventListener('click', () => act.tray());
  remove.addEventListener('click', () => act.remove());
  done.addEventListener('click', () => act.done());
  controls.append(tray, remove, done);
  stage.append(prompt, train, controls, robot);
  root.append(bar.bar, stage);
  container.append(root);

  function startRound() {
    const lvl = tracker.level();
    const { cars, missing, dir } = makeRound(lvl, Math.random);
    let slipped = false;
    let active = 0; // index into missing
    let added = 0;
    let misses = 0;
    let busy = false;
    const finished = new Set();

    const ask = (dir === 'down' ? 'Count down the train. ' : '')
      + (missing.length > 1 ? 'Build the missing cars!' : 'Build the missing car!');
    prompt.textContent = ask;
    robot.innerHTML = renderRobot(armor, 'question');
    life.say(ask);

    const need = () => cars[missing[active]];
    const showNumber = () => numeralHint(lvl) || misses >= 2;

    function render() {
      remove.disabled = busy || added === 0;
      train.innerHTML = '';
      train.append(el('span', 'nt-engine', '🚂'));
      cars.forEach((n, i) => {
        const car = el('div', 'nt-car');
        if (!missing.includes(i) || finished.has(i)) {
          car.append(renderStack(n));
        } else if (i === missing[active]) {
          car.classList.add('nt-gap');
          car.classList.add('nt-active');
          car.dataset.need = String(n);
          if (misses >= 2) car.classList.add('hint');
          car.append(el('div', 'nt-goal', showNumber() ? `Make ${n}` : '?'));
          if (added > 0) car.append(renderStack(added));
        } else {
          car.classList.add('nt-gap');
          car.append(el('div', 'nt-goal', '?'));
        }
        train.append(car);
      });
    }

    act.remove = () => {
      if (busy || life.finished || added === 0 || !tryTap()) return;
      added -= 1;
      if (added > 0) countAloud(added, life.say);
      render();
    };
    act.tray = () => {
      if (busy || life.finished || !tryTap() || added >= TRAY_LIMIT) return;
      added += 1;
      countAloud(added, life.say);
      render();
    };
    act.done = () => {
      if (busy || life.finished || !tryTap()) return;
      if (added === 0) {
        life.say('Tap the tray to add blocks');
        return;
      }
      if (added !== need()) {
        slipped = true;
        misses += 1;
        life.say(misses >= 2 ? `Make ${numberWord(need())}` : 'Try again. Look at the cars next to it');
        render();
        return;
      }
      finished.add(missing[active]);
      active += 1;
      added = 0;
      misses = 0;
      if (active < missing.length) {
        render();
        return;
      }
      busy = true;
      stars += 1;
      round += 1;
      if (!slipped) correct += 1;
      tracker.record(!slipped);
      bar.fill(stars);
      chime();
      showStarBurst(stage);
      robot.innerHTML = renderRobot(armor, 'correct');
      render();
      const closing = `The train counts ${cars.map(numberWord).join(', ')}`;
      life.say(closing);
      life.later(next, closingDelay(closing));
    };

    render();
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
