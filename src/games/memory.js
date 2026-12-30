import { createTracker } from '../difficulty.js';
import { say, cancelSpeech } from '../speech.js';
import { renderRobot } from '../robot.js';
import {
  ROUNDS, randInt, createTapLock, el, createStarBar, chime, showStarBurst, createLifecycle,
} from './common.js';

const GRID = 12;
const ICONS = ['🍃', '🪨', '🌼', '🍄', '🦋', '🐞', '🐚', '⭐'];

export function makeCards(level, rng) {
  const pairs = Math.min(6, 2 + Math.floor((level - 1) / 2));
  const chosen = [];
  while (chosen.length < pairs) {
    const index = randInt(rng, 0, ICONS.length - 1);
    if (!chosen.includes(index)) chosen.push(index);
  }
  return chosen.concat(chosen).sort(() => rng() - 0.5).map((symbol, index) => ({ id: index, symbol, pair: chosen.indexOf(symbol) }));
}

export function play(container, level, onDone, armor = 'training') {
  const tracker = createTracker(level, 1, 10);
  const life = createLifecycle();
  const lock = createTapLock(360);
  let round = 0, stars = 0, correct = 0, firstTap = null, busy = false;
  let cards = [];

  container.innerHTML = '';
  const root = el('div', 'game memory-game');
  const bar = createStarBar(ROUNDS);
  const stage = el('div', 'game-stage memory-stage');
  const prompt = el('div', 'cp-prompt', 'Find the matching pairs!');
  const status = el('p', 'memory-status', 'Look carefully. Remember the pictures!');
  const board = el('div', 'memory-board');
  const dino = el('div', 'memory-dino'); dino.innerHTML = renderRobot(armor);
  stage.append(prompt, status, board, dino);
  root.append(bar.bar, stage);
  container.append(root);

  function startRound() {
    cards = makeCards(tracker.level(), Math.random);
    firstTap = null; busy = false;
    board.innerHTML = '';
    status.textContent = 'Tap two cards to find a pair.';
    cards.forEach((card) => {
      const btn = el('button', 'memory-card');
      btn.type = 'button'; btn.dataset.pair = String(card.pair); btn.dataset.id = String(card.id);
      btn.setAttribute('aria-label', 'Hidden picture card');
      btn.textContent = '?';
      btn.addEventListener('click', () => reveal(btn, card));
      board.append(btn);
    });
    life.say('Look at the pictures. Can you find the matching pairs?');
  }

  function reveal(btn, card) {
    if (life.finished || busy || btn.classList.contains('matched') || btn.classList.contains('revealed') || !lock()) return;
    btn.classList.add('revealed'); btn.textContent = card.symbol;
    if (!firstTap) {
      firstTap = { btn, card };
      return;
    }
    busy = true;
    if (firstTap.card.pair === card.pair) {
      firstTap.btn.classList.add('matched'); btn.classList.add('matched');
      stars += 1; correct += 1; tracker.record(true);
      status.textContent = 'A perfect match! ✨';
      say('A match! Well done!');
      chime(); showStarBurst(stage); bar.fill(Math.min(ROUNDS,stars));
      round += 1; firstTap = null;
      life.later(() => {
        busy = false;
        if (round >= ROUNDS) finish();
        else startRound();
      }, 950);
    } else {
      tracker.record(false);
      status.textContent = 'Not a match. Let’s remember where they are!';
      say('Not a match. Try another pair!');
      const previous = firstTap.btn;
      firstTap = null;
      life.later(() => {
        previous.classList.remove('revealed'); previous.textContent = '?';
        btn.classList.remove('revealed'); btn.textContent = '?';
        busy = false;
      }, 850);
    }
  }

  function finish() {
    life.stop();
    say('Wonderful memory, little explorer!');
    onDone({ correct, total: ROUNDS, stars: Math.min(ROUNDS, stars) });
  }

  startRound();
  return { stop() { life.stop(); cancelSpeech(); return { correct, total: round, stars: Math.min(ROUNDS,stars) }; } };
}
