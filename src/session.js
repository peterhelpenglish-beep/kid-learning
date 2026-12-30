import { loadState, saveState, addStars, completeSession, isoDateLocal } from './state.js';
import { levelForXp, armorForLevel } from './levels.js';
import { renderRobot } from './robot.js';
import { say } from './speech.js';
import { play as playCountPop } from './games/countpop.js';
import { play as playFeedX } from './games/feedx.js';
import { el } from './games/common.js';
import { enqueue } from './sync.js';
import { attachParentAccess } from './parent.js';

export const CALM_MS = 15000;
export const LEVEL_UP_MS = 1800;
export const DANCE_BREAK_MS = 20000;
export const WATCHDOG_MS = 180000;
const ACTIVITIES = 3;
const GAMES = {
  countpop: { key: 'count', play: playCountPop },
  feedx: { key: 'feed', play: playFeedX },
};

const WORLDS = ['Leafy Valley', 'Pebble River', 'Fossil Garden', 'Rainbow Sky Island'];

export function worldForSessions(sessions) {
  const completed = Number.isFinite(Number(sessions)) ? Math.max(0, Math.floor(Number(sessions))) : 0;
  return WORLDS[Math.min(3, Math.floor(completed / 15))];
}

export function planSession(state) {
  const n = Number(state && state.sessions);
  const odd = Number.isFinite(n) && Math.abs(Math.trunc(n)) % 2 === 1;
  return odd ? ['feedx', 'countpop', 'feedx'] : ['countpop', 'feedx', 'countpop'];
}

export function isLocked(state, isoDate) {
  return Boolean(state && state.lastSessionDate && state.lastSessionDate === isoDate);
}

export { isoDateLocal };

export function needsRefresh(renderedDate, now, busy) {
  return !busy && renderedDate !== isoDateLocal(now);
}

export function nextDifficulty(level, correct, total) {
  const base = Number.isFinite(level) ? level : 1;
  let next = base;
  if (total > 0 && correct === total) next = base + 1;
  else if (total > 0 && correct <= total / 2) next = base - 1;
  return Math.min(10, Math.max(1, next));
}

export function updateDifficulty(state, key, result) {
  const current = state.difficulty[key];
  if (!result || result.partial || !(result.total > 0)) return { difficulty: state.difficulty, countPlays: state.countPlays };
  let level = nextDifficulty(current, result.correct, result.total);
  let countPlays = state.countPlays;
  if (key === 'count') {
    countPlays += 1;
    if (level > current && countPlays % 2 !== 0) level = current;
  }
  return { difficulty: { ...state.difficulty, [key]: level }, countPlays };
}

export function isLockedToday(storage, now) {
  return isLocked(loadState(storage), isoDateLocal(now));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));

function robotBox(state, className) {
  const box = el('div', className);
  box.innerHTML = renderRobot(armorForLevel(levelForXp(state.xp)));
  return box;
}

function showLocked(container, state, announce, storage, onChange) {
  const screen = el('div', 'screen locked');
  const kicker = el('div', 'completion-kicker', '✦  ADVENTURE COMPLETE  ✦');
  const robot = robotBox(state, 'robot-big wave');
  const title = el('h1', 'title', 'You did it, little explorer!');
  if (storage) {
    attachParentAccess(robot, container, storage, onChange);
    attachParentAccess(title, container, storage, onChange);
  }
  const stars = el('div', 'locked-stars', '★ ' + state.stars);
  const hint = el('p', 'locked-hint', 'You discovered something wonderful today. Rest now, little explorer. There’s another adventure waiting tomorrow!');
  screen.append(kicker, robot, title, stars, hint);
  container.innerHTML = '';
  container.append(screen);
  if (announce) say('You did it! You are a wonderful explorer. See you tomorrow!');
}

async function showLevelUp(container, state, ms) {
  const screen = el('div', 'screen levelup');
  screen.append(el('div', 'completion-kicker', '✦  NEW DISCOVERY  ✦'));
  screen.append(el('h1', 'title', 'A new explorer outfit!'));
  screen.append(robotBox(state, 'robot-big pop'));
  screen.append(el('p', 'locked-hint', 'Dino has a new explorer look. Wonderful discoveries take little steps.'));
  container.innerHTML = '';
  container.append(screen);
  say('A new explorer outfit!');
  await sleep(ms);
}

async function showDanceBreak(container, state, ms) {
  if (ms <= 0) return;
  const screen = el('div', 'screen dance-break');
  screen.append(el('div', 'completion-kicker', '✦  LITTLE BODY BREAK  ✦'));
  screen.append(el('h1', 'title', 'Wiggle with Dino!'));
  screen.append(robotBox(state, 'dance-dino'));
  const cue = el('p', 'dance-cue', '');
  screen.append(cue);
  container.innerHTML = '';
  const steps = [
    { text: 'Stretch up high', voice: 'Stretch up high!' },
    { text: 'Wiggle side to side', voice: 'Wiggle side to side!' },
    { text: 'Clap your hands softly', voice: 'Clap your hands softly!' },
    { text: 'Take a little bow', voice: 'Take a little bow!' },
  ];
  const each = ms / steps.length;
  for (const step of steps) {
    cue.textContent = step.text;
    say(step.voice);
    await sleep(each);
  }
}

async function showCalm(container, ms) {
  const screen = el('div', 'screen calm');
  const orb = el('div', 'calm-orb');
  orb.setAttribute('aria-hidden', 'true');
  screen.append(orb, el('p', 'calm-text', 'Take a gentle breath... in and out.'));
  container.innerHTML = '';
  container.append(screen);
  await sleep(ms);
}

function playActivity(container, game, level, watchdogMs, armor) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let handle = null;
    let timer = null;
    const settle = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    timer = setTimeout(() => {
      let partial = {};
      try {
        partial = (handle && typeof handle.stop === 'function' && handle.stop()) || {};
      } catch {
        partial = {};
      }
      settle({ ...partial, partial: true });
    }, watchdogMs);
    try {
      handle = game.play(container, level, settle, armor);
    } catch (err) {
      settled = true;
      clearTimeout(timer);
      reject(err);
    }
  });
}

let running = false;

function lockedFallback(container, state, storage, onChange) {
  try { showLocked(container, state, false, storage, onChange); }
  catch { try { container.textContent = 'See you soon, explorer!'; } catch { /* no-op */ } }
}

export function runSession(container, storage, now, options = {}) {
  if (running) return;
  const date = isoDateLocal(now);
  let state = loadState(storage);
  if (isLocked(state, date)) {
    lockedFallback(container, state, storage, options.onChange);
    return;
  }
  running = true;
  const calmMs = Number.isFinite(options.calmMs) ? options.calmMs : CALM_MS;
  const levelUpMs = Number.isFinite(options.levelUpMs) ? options.levelUpMs : LEVEL_UP_MS;
  const danceBreakMs = Number.isFinite(options.danceBreakMs) ? options.danceBreakMs : DANCE_BREAK_MS;
  const watchdogMs = Number.isFinite(options.watchdogMs) ? options.watchdogMs : WATCHDOG_MS;
  const games = options.games || GAMES;
  (async () => {
    const levelBefore = levelForXp(state.xp);
    const marker = state.todayProgress;
    const resumeAt = marker && marker.date === date ? Math.min(marker.done, ACTIVITIES) : 0;
    state = { ...state, todayProgress: { date, done: resumeAt } };
    const plan = planSession(state);
    for (let i = resumeAt; i < plan.length; i += 1) {
      const id = plan[i];
      const key = games[id].key;
      const played = state.difficulty[key];
      const armor = armorForLevel(levelForXp(state.xp));
      const result = (await playActivity(container, games[id], played, watchdogMs, armor)) || {};
      const stars = Number.isFinite(result.stars) ? Math.max(0, result.stars) : 0;
      enqueue(storage, { type: 'activity_done', at: new Date().toISOString(),
        data: { game: id, correct: result.correct || 0, total: result.total || 0, stars, level: played } });
      state = addStars(state, stars);
      state = { ...state, ...updateDifficulty(state, key, result), todayProgress: { date, done: i + 1 } };
      saveState(storage, state);
      if (i < ACTIVITIES - 1) await showDanceBreak(container, state, danceBreakMs);
    }
    state = { ...completeSession(state, date), todayProgress: null };
    saveState(storage, state);
    enqueue(storage, { type: 'session_done', at: new Date().toISOString(),
      data: { xp: state.xp, stars: state.stars, level: levelForXp(state.xp), streak: state.streak } });
    if (levelForXp(state.xp) > levelBefore) await showLevelUp(container, state, levelUpMs);
    await showCalm(container, calmMs);
    showLocked(container, state, true, storage, options.onChange);
  })().catch(() => lockedFallback(container, state, storage, options.onChange))
    .finally(() => { running = false; if (typeof options.onDone === 'function') options.onDone(); });
}
