import { createTracker } from '../difficulty.js';
import { say } from '../speech.js';
import { renderRobot } from '../robot.js';
import {
  ROUNDS, numberWord, randInt, createTapLock, el, createStarBar, chime, showStarBurst,
} from './common.js';

export function maxTarget(level) {
  if (level <= 6) return Math.min(level + 2, 10);
  return Math.min(20, Math.round(10 + (level - 6) * 2.5));
}

export function makeRound(level, rng) {
  const target = randInt(rng, 1, maxTarget(level));
  const bubbles = Math.min(target + randInt(rng, 1, 3), 23);
  return { target, bubbles };
}

export function play(container, level, onDone) {
  const tracker = createTracker(level, 1, 10);
  const tryTap = createTapLock();
  let round = 0;
  let stars = 0;
  let finished = false;

  container.innerHTML = '';
  const root = el('div', 'game countpop');
  const stage = el('div', 'game-stage');
  const bar = createStarBar(ROUNDS);
  const prompt = el('div', 'cp-prompt');
  const counter = el('div', 'cp-counter');
  const field = el('div', 'cp-field');
  const robot = el('div', 'cp-robot');
  robot.innerHTML = renderRobot('training');
  stage.append(prompt, counter, field);
  root.append(bar.bar, stage, robot);
  container.append(root);

  function startRound() {
    const { target, bubbles } = makeRound(tracker.level(), Math.random);
    let count = 0;
    let locked = false;
    field.innerHTML = '';
    prompt.textContent = `Pop ${target}`;
    counter.textContent = '0';
    say(`Pop ${numberWord(target)}`);

    for (let i = 0; i < bubbles; i += 1) {
      const bubble = el('button', 'bubble');
      bubble.type = 'button';
      bubble.style.setProperty('--dur', `${3.2 + (i % 5) * 0.5}s`);
      bubble.style.setProperty('--delay', `${-(i % 7) * 0.4}s`);
      bubble.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        if (locked || bubble.disabled || !tryTap()) return;
        bubble.disabled = true;
        count += 1;
        bubble.textContent = String(count);
        bubble.classList.add('popped');
        counter.textContent = String(count);
        if (count < target) {
          say(numberWord(count));
          return;
        }
        locked = true;
        say(`${numberWord(count)}. Great job!`);
        endRound();
      });
      field.append(bubble);
    }
  }

  function endRound() {
    stars += 1;
    tracker.record(true);
    bar.fill(stars);
    chime();
    showStarBurst(stage);
    field.querySelectorAll('.bubble:not(.popped)').forEach((b) => {
      b.disabled = true;
      b.classList.add('fade');
    });
    round += 1;
    setTimeout(next, 1500);
  }

  function next() {
    if (finished) return;
    if (round >= ROUNDS) {
      finished = true;
      onDone({ correct: stars, total: ROUNDS, stars });
      return;
    }
    startRound();
  }

  startRound();
}
