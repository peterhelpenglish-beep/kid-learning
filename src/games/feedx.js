import { createTracker } from '../difficulty.js';
import { cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import {
  ROUNDS, numberWord, randInt, createTapLock, el, createStarBar, chime, showStarBurst, createLifecycle,
} from './common.js';

const DRAG_START_PX = 12;
const FRUITS = ['🍎', '🍐', '🍊', '🍌', '🍓', '🍑'];

export function maxSum(level) {
  return level >= 6 ? 10 : Math.min(10, 3 + level);
}

export function makeRound(level, rng) {
  const top = maxSum(level);
  const maxB = level >= 6 ? top - 1 : level - 1;
  const b = randInt(rng, 0, maxB);
  const a = randInt(rng, 1, top - b);
  return { a, b, answer: a + b };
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

function cells(count, className) {
  const group = el('div', `cell-group ${className}`);
  for (let i = 0; i < count; i += 1) group.append(el('span', 'cell'));
  return group;
}

export function play(container, level, onDone, armor = 'training') {
  const tracker = createTracker(level, 1, 10);
  const tryTap = createTapLock();
  let round = 0;
  let stars = 0;
  let correct = 0;
  const life = createLifecycle();
  let tokens = [];

  container.innerHTML = '';
  const root = el('div', 'game feedx');
  const stage = el('div', 'game-stage');
  const bar = createStarBar(ROUNDS);
  const prompt = el('div', 'fx-prompt');
  const robot = el('div', 'fx-robot');
  const tray = el('div', 'fx-tray');
  stage.append(prompt, robot);
  root.append(bar.bar, stage, tray);
  container.append(root);

  function startRound() {
    const { a, b, answer } = makeRound(tracker.level(), Math.random);
    const choices = makeChoices(answer, Math.random);
    let wrong = 0;
    let done = false;

    prompt.innerHTML = '';
    const sum = el('div', 'fx-sum', b > 0 ? `${a} + ${b}` : String(a));
    const cellRow = el('div', 'fx-cells');
    cellRow.append(cells(a, 'a'));
    if (b > 0) cellRow.append(el('span', 'fx-plus', '+'), cells(b, 'b'));
    prompt.append(sum, cellRow);
    tray.innerHTML = '';
    robot.innerHTML = renderRobot(armor, 'question');
    tokens = [];
    life.say(b > 0 ? `Feed Dino ${numberWord(a)} plus ${numberWord(b)}` : `Feed Dino ${numberWord(a)}`);

    function submit(token, value) {
      if (done || life.finished || !tryTap()) return;
      if (value === answer) {
        done = true;
        token.classList.add('eaten');
        life.say(b > 0 ? `${numberWord(a)} plus ${numberWord(b)} is ${numberWord(answer)}. Yum!` : `${numberWord(answer)}. Yum!`);
        endRound(wrong === 0);
        return;
      }
      wrong += 1;
      token.classList.add('tried');
      life.say('Try again!');
      if (wrong >= 2) {
        tokens.forEach((t) => {
          t.classList.toggle('hint', Number(t.dataset.value) === answer);
        });
      }
    }

    choices.forEach((value, index) => {
      const token = el('button', 'token');
      token.type = 'button';
      token.dataset.value = String(value);
      token.setAttribute('aria-label', `Feed Dino with ${value}`);
      token.append(el('span', 'token-fruit', FRUITS[(round + index) % FRUITS.length]));
      token.append(el('span', 'token-value', String(value)));
      attachDrag(token, robot, () => submit(token, value));
      tokens.push(token);
      tray.append(token);
    });
  }

  function endRound(firstTry) {
    stars += 1;
    if (firstTry) correct += 1;
    tracker.record(firstTry);
    bar.fill(stars);
    chime();
    robot.innerHTML = renderRobot(armor, 'correct');
    showStarBurst(stage);
    robot.classList.add('happy');
    round += 1;
    life.later(() => {
      robot.classList.remove('happy');
      next();
    }, 1500);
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

function attachDrag(token, target, onDrop) {
  let startX = 0;
  let startY = 0;
  let activeId = null;
  let dragging = false;

  function reset() {
    activeId = null;
    dragging = false;
    token.classList.remove('dragging');
    token.style.transform = '';
  }

  token.addEventListener('pointerdown', (event) => {
    if (activeId !== null || token.classList.contains('eaten')) return;
    event.preventDefault();
    activeId = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    try { token.setPointerCapture(activeId); } catch { /* ignore */ }
  });

  token.addEventListener('pointermove', (event) => {
    if (event.pointerId !== activeId) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;
    if (!dragging && Math.hypot(dx, dy) < DRAG_START_PX) return;
    dragging = true;
    token.classList.add('dragging');
    token.style.transform = `translate(${dx}px, ${dy}px) scale(1.1)`;
  });

  token.addEventListener('pointerup', (event) => {
    if (event.pointerId !== activeId) return;
    let hit = !dragging;
    if (dragging) {
      const r = target.getBoundingClientRect();
      hit = event.clientX >= r.left && event.clientX <= r.right
        && event.clientY >= r.top && event.clientY <= r.bottom;
    }
    reset();
    if (hit) onDrop();
  });

  token.addEventListener('pointercancel', (event) => {
    if (event.pointerId === activeId) reset();
  });

  token.addEventListener('lostpointercapture', () => {
    if (activeId !== null) reset();
  });
}
