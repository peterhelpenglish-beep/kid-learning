import { createTracker } from '../difficulty.js';
import { cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import {
  ROUNDS, numberWord, randInt, createTapLock, el, createStarBar, chime, showStarBurst, createLifecycle, closingDelay,
} from './common.js';
import { renderStack, countAloud } from './blocks.js';

export const maxStart = (level) => (level <= 3 ? 5 : Math.min(10, level + 2));
export const maxTake = (level) => (level <= 3 ? 2 : Math.min(9, level - 1));

export function makeRound(level, rng) {
  const n = randInt(rng, 2, maxStart(level));
  const take = randInt(rng, 1, Math.min(maxTake(level), n - 1));
  return { n, take, answer: n - take };
}

export function play(container, level, onDone, armor = 'training') {
  const tracker = createTracker(level, 1, 10);
  const tryTap = createTapLock();
  const life = createLifecycle();
  let round = 0;
  let stars = 0;
  let correct = 0;

  container.innerHTML = '';
  const root = el('div', 'game take-away');
  const stage = el('div', 'game-stage ta-stage');
  const bar = createStarBar(ROUNDS);
  const prompt = el('div', 'cp-prompt');
  const equation = el('div', 'ta-equation');
  const board = el('div', 'ta-board');
  const robot = el('div', 'ta-robot');
  stage.append(prompt, equation, board, robot);
  root.append(bar.bar, stage);
  container.append(root);

  function startRound() {
    const { n, take, answer } = makeRound(tracker.level(), Math.random);
    let eaten = 0;

    const ask = `Dino is hungry. Take away ${take}!`;
    prompt.textContent = ask;
    equation.textContent = `${n} take away ${take}`;
    robot.innerHTML = renderRobot(armor, 'question');
    life.say(`${ask} ${numberWord(n)} blocks.`);

    function onCube(index, cube) {
      if (life.finished || !tryTap()) return;
      cube.classList.add('eaten');
      cube.disabled = true;
      eaten += 1;
      if (eaten < take) {
        countAloud(eaten, life.say);
        return;
      }
      stars += 1;
      round += 1;
      correct += 1;
      tracker.record(true);
      bar.fill(stars);
      chime();
      showStarBurst(stage);
      robot.innerHTML = renderRobot(armor, 'correct');
      const sentence = `${n} take away ${take} is ${answer}`;
      equation.textContent = sentence;
      // The last block's number is spoken first so it is not cut off by the sentence.
      const spoken = `${numberWord(eaten)}. ${numberWord(n)} take away ${numberWord(take)} is ${numberWord(answer)}`;
      life.say(spoken);
      board.innerHTML = '';
      board.append(renderStack(answer));
      life.later(next, closingDelay(spoken));
    }

    board.innerHTML = '';
    board.append(renderStack(n, { onCube }));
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
