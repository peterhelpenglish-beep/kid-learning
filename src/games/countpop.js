import { createTracker } from '../difficulty.js';
import { cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import {
  ROUNDS, numberWord, randInt, createTapLock, el, createStarBar, chime, showStarBurst, createLifecycle,
} from './common.js';

const MAX_BUBBLES = 22;
const DENSE_FROM = 13;

export function maxTarget(level) {
  if (level <= 6) return Math.min(level + 2, 10);
  return Math.min(20, Math.round(10 + (level - 6) * 2.5));
}

export function makeRound(level, rng) {
  const target = randInt(rng, 1, maxTarget(level));
  const bubbles = Math.min(target + randInt(rng, 1, 3), MAX_BUBBLES);
  return { target, bubbles };
}

export function play(container, level, onDone, armor = 'training') {
  const tracker = createTracker(level, 1, 10);
  const tryTap = createTapLock();
  let round = 0;
  let stars = 0;
  const life = createLifecycle();
  let bubbles = [];

  container.innerHTML = '';
  const root = el('div', 'game countpop');
  const stage = el('div', 'game-stage');
  const bar = createStarBar(ROUNDS);
  const prompt = el('div', 'cp-prompt');
  const counter = el('div', 'cp-counter');
  const field = el('div', 'cp-field');
  const robot = el('div', 'cp-robot');
  stage.append(prompt, counter, field);
  root.append(bar.bar, stage, robot);
  container.append(root);

  function startRound() {
    const { target, bubbles: bubbleCount } = makeRound(tracker.level(), Math.random);
    let count = 0;
    let locked = false;
    bubbles = [];
    field.innerHTML = '';
    robot.innerHTML = renderRobot(armor, 'question');
    field.classList.toggle('dense', bubbleCount >= DENSE_FROM);
    prompt.textContent = `Pop ${target} dino eggs`;
    counter.textContent = '0';
    life.say(`Pop ${numberWord(target)} dinosaur eggs`);

    for (let i = 0; i < bubbleCount; i += 1) {
      const bubble = el('button', 'bubble');
      bubble.type = 'button';
      bubble.style.setProperty('--dur', `${3.2 + (i % 5) * 0.5}s`);
      bubble.style.setProperty('--delay', `${-(i % 7) * 0.4}s`);
      bubble.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        if (life.finished || locked || bubble.disabled || !tryTap()) return;
        bubble.disabled = true;
        count += 1;
        bubble.textContent = String(count);
        bubble.classList.add('popped');
        counter.textContent = String(count);
        if (count < target) {
          life.say(numberWord(count));
          return;
        }
        locked = true;
        life.say(`${numberWord(count)}. Great job!`);
        endRound();
      });
      bubbles.push(bubble);
      field.append(bubble);
    }
  }

  function endRound() {
    stars += 1;
    tracker.record(true);
    bar.fill(stars);
    chime();
    robot.innerHTML = renderRobot(armor, 'correct');
    showStarBurst(stage);
    bubbles.filter((b) => !b.classList.contains('popped')).forEach((b) => {
      b.disabled = true;
      b.classList.add('fade');
    });
    round += 1;
    life.later(next, 1500);
  }

  function next() {
    if (life.finished) return;
    if (round >= ROUNDS) {
      life.stop();
      onDone({ correct: stars, total: ROUNDS, stars });
      return;
    }
    startRound();
  }

  startRound();

  return {
    stop() {
      life.stop();
      cancelSpeech();
      return { correct: stars, total: round, stars };
    },
  };
}
