import { loadState, saveState, addStars, completeSession } from './state.js';
import { levelForXp, armorForLevel } from './levels.js';
import { renderRobot } from './robot.js';
import { say } from './speech.js';
import { play as playCountPop } from './games/countpop.js';
import { play as playFeedX } from './games/feedx.js';
import { el } from './games/common.js';
import { enqueue } from './sync.js';

export const CALM_MS = 15000;
const LEVEL_UP_MS = 4000;

const GAMES = {
  countpop: { key: 'count', play: playCountPop },
  feedx: { key: 'feed', play: playFeedX },
};

export function planSession(state) {
  const n = Number(state && state.sessions);
  const odd = Number.isFinite(n) && Math.abs(Math.trunc(n)) % 2 === 1;
  return odd ? ['feedx', 'countpop', 'feedx'] : ['countpop', 'feedx', 'countpop'];
}

export function isLocked(state, isoDate) {
  return Boolean(state && state.lastSessionDate && state.lastSessionDate === isoDate);
}

export function isoDateLocal(now) {
  const pad = (v) => String(v).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function nextDifficulty(level, correct, total) {
  const base = Number.isFinite(level) ? level : 1;
  let next = base;
  if (total > 0 && correct === total) next = base + 1;
  else if (total > 0 && correct <= total / 2) next = base - 1;
  return Math.min(10, Math.max(1, next));
}

export function isLockedToday(storage, now) {
  return isLocked(loadState(storage), isoDateLocal(now));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function robotBox(state, className) {
  const box = el('div', className);
  box.innerHTML = renderRobot(armorForLevel(levelForXp(state.xp)));
  return box;
}

function showLocked(container, state, announce) {
  const screen = el('div', 'screen locked');
  screen.append(robotBox(state, 'robot-big wave'));
  screen.append(el('h1', 'title', 'See you tomorrow!'));
  screen.append(el('div', 'locked-stars', `\u2605 ${state.stars}`));
  const more = levelForXp(state.xp) < 6;
  screen.append(el('p', 'locked-hint', more
    ? 'Tomorrow X wants to play again and get closer to new armor!'
    : 'Tomorrow X has more games to play with you!'));
  container.innerHTML = '';
  container.append(screen);
  if (announce) say('See you tomorrow!');
}

async function showLevelUp(container, state) {
  const screen = el('div', 'screen levelup');
  screen.append(el('h1', 'title', 'Level up!'));
  screen.append(robotBox(state, 'robot-big pop'));
  screen.append(el('p', 'locked-hint', `Level ${levelForXp(state.xp)}`));
  container.innerHTML = '';
  container.append(screen);
  say('Level up!');
  await sleep(LEVEL_UP_MS);
}

async function showCalm(container, ms) {
  const screen = el('div', 'screen calm');
  const orb = el('div', 'calm-orb');
  orb.setAttribute('aria-hidden', 'true');
  screen.append(orb, el('p', 'calm-text', 'Breathe in... breathe out...'));
  container.innerHTML = '';
  container.append(screen);
  await sleep(ms);
}

function playActivity(container, id, level) {
  return new Promise((resolve) => {
    GAMES[id].play(container, level, resolve);
  });
}

let running = false;

export function runSession(container, storage, now, options = {}) {
  if (running) return;
  const date = isoDateLocal(now);
  let state = loadState(storage);
  if (isLocked(state, date)) {
    showLocked(container, state, false);
    return;
  }
  running = true;
  const calmMs = Number.isFinite(options.calmMs) ? options.calmMs : CALM_MS;

  (async () => {
    const levelBefore = levelForXp(state.xp);
    for (const id of planSession(state)) {
      const key = GAMES[id].key;
      const played = state.difficulty[key];
      const result = (await playActivity(container, id, played)) || {};
      const stars = Number.isFinite(result.stars) ? Math.max(0, result.stars) : 0;
      enqueue(storage, {
        type: 'activity_done',
        at: new Date().toISOString(),
        data: { game: id, correct: result.correct || 0, total: result.total || 0, stars, level: played },
      });
      state = addStars(state, stars);
      state = {
        ...state,
        difficulty: {
          ...state.difficulty,
          [key]: nextDifficulty(state.difficulty[key], result.correct, result.total),
        },
      };
      saveState(storage, state);
    }
    state = completeSession(state, date);
    saveState(storage, state);
    enqueue(storage, {
      type: 'session_done',
      at: new Date().toISOString(),
      data: { xp: state.xp, stars: state.stars, level: levelForXp(state.xp), streak: state.streak },
    });
    if (levelForXp(state.xp) > levelBefore) await showLevelUp(container, state);
    await showCalm(container, calmMs);
    showLocked(container, state, true);
  })()
    .catch(() => {
      showLocked(container, state, false);
    })
    .finally(() => {
      running = false;
      if (typeof options.onDone === 'function') options.onDone();
    });
}
