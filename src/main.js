import { runSession, isLockedToday, isoDateLocal, needsRefresh } from './session.js';
import { unlockAudio } from './speech.js';
import { flush } from './sync.js';
import { getSheetUrl, saveSheetUrl, readSheetFromHash } from './config.js';
import { attachParentAccess, openParentForm } from './parent.js';
import { loadState } from './state.js';
import { adoptExistingPlayer } from './placement.js';
import { showFirstRun, runPlacement } from './placement-ui.js';
import { renderRobot } from './robot.js';
import { levelForXp, armorForLevel } from './levels.js';

const WORLDS = [
  { name: 'Leafy Valley', emoji: '🌿', detail: 'Count, colours & little creatures' },
  { name: 'Pebble River', emoji: '💧', detail: 'Numbers, adding & first letters' },
  { name: 'Fossil Garden', emoji: '🦕', detail: 'ABC sounds, shapes & patterns' },
  { name: 'Rainbow Sky Island', emoji: '🌈', detail: 'Little words & big discoveries' },
];

export function worldIndexForSessions(sessions) {
  const completed = Number.isFinite(Number(sessions)) ? Math.max(0, Math.floor(Number(sessions))) : 0;
  return Math.min(WORLDS.length - 1, Math.floor(completed / 15));
}

export function getStorage(win = globalThis.window) {
  try {
    const store = win.localStorage;
    store.getItem('xk.probe');
    store.setItem('xk.probe', '1');
    store.removeItem('xk.probe');
    return store;
  } catch {
    const mem = new Map();
    return {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => { mem.set(k, String(v)); },
      removeItem: (k) => { mem.delete(k); },
    };
  }
}

// One-time setup link: .../#sheet=<encoded Apps Script URL>
export function consumeSheetHash(storage, win) {
  try {
    const hash = win.location.hash;
    if (!/^#?sheet=/.test(hash)) return;
    const url = readSheetFromHash(hash);
    if (url) saveSheetUrl(storage, url);
    win.history.replaceState(null, '', win.location.pathname + win.location.search);
  } catch {
    // setup link is optional
  }
}

export function requestPersistence(nav = globalThis.navigator) {
  try {
    const result = nav && nav.storage && typeof nav.storage.persist === 'function' && nav.storage.persist();
    if (result && typeof result.catch === 'function') result.catch(() => {});
  } catch {
    // persistence is a best-effort request
  }
}

function syncQuietly(storage) {
  try {
    const url = getSheetUrl(storage);
    if (!url || typeof fetch !== 'function') return;
    flush(storage, fetch.bind(globalThis), url).catch(() => {});
  } catch {
    // sync never affects play
  }
}

let storage = null;
let renderedDate = '';
let busy = false;
let placedThisLoad = false;

function restart() {
  placedThisLoad = false;
  start();
}

function renderWorldMap(state) {
  const activeIndex = worldIndexForSessions(state.sessions);
  const map = document.createElement('section');
  map.className = 'world-map';
  map.setAttribute('aria-label', 'Dino’s exploration map');

  const heading = document.createElement('div');
  heading.className = 'map-heading';
  heading.textContent = 'Dino’s world';

  const route = document.createElement('div');
  route.className = 'world-route';
  WORLDS.forEach((world, index) => {
    const card = document.createElement('div');
    card.className = 'world-card' + (index === activeIndex ? ' current' : index < activeIndex ? ' visited' : ' ahead');
    const marker = document.createElement('div');
    marker.className = 'world-marker';
    marker.textContent = world.emoji;
    const name = document.createElement('div');
    name.className = 'world-name';
    name.textContent = world.name;
    const description = document.createElement('div');
    description.className = 'world-detail';
    description.textContent = world.detail;
    const status = document.createElement('div');
    status.className = 'world-status';
    status.textContent = index === activeIndex ? 'Today’s adventure' : index < activeIndex ? 'Explored together' : 'Waiting to be discovered';
    card.append(marker, name, description, status);
    route.append(card);
  });

  map.append(heading, route);
  return map;
}

export function start() {
  const app = document.getElementById('app');
  app.innerHTML = '';
  storage = storage || getStorage();
  const onDone = () => {
    busy = false;
    syncQuietly(storage);
  };
  renderedDate = isoDateLocal(new Date());
  syncQuietly(storage);
  adoptExistingPlayer(storage, isoDateLocal(new Date()));

  if (isLockedToday(storage, new Date())) {
    runSession(app, storage, new Date(), { onChange: restart });
    return;
  }

  if (!placedThisLoad && !loadState(storage).placement) {
    showFirstRun(app, storage, () => {
      busy = true;
      unlockAudio();
      runPlacement(app, storage, new Date(), () => {
        busy = false;
        placedThisLoad = true;
        start();
      });
    }, () => openParentForm(app, storage, Math.random, restart));
    return;
  }

  const state = loadState(storage);
  const level = levelForXp(state.xp);
  const screen = document.createElement('div');
  screen.className = 'screen home-screen';

  const identity = document.createElement('div');
  identity.className = 'home-hero';
  const mascot = document.createElement('div');
  mascot.className = 'home-dino';
  mascot.innerHTML = renderRobot(armorForLevel(level));
  const copy = document.createElement('div');
  copy.className = 'home-copy';
  const title = document.createElement('h1');
  title.className = 'title';
  title.textContent = 'Dino Adventurer';
  const subtitle = document.createElement('p');
  subtitle.className = 'subtitle';
  subtitle.textContent = 'Little steps, big discoveries!';
  copy.append(title, subtitle);
  identity.append(mascot, copy);
  attachParentAccess(identity, app, storage, restart);

  const progress = document.createElement('div');
  progress.className = 'explorer-progress';
  progress.textContent = '★ ' + state.stars + '  ·  Explorer level ' + level;

  const button = document.createElement('button');
  button.className = 'btn';
  button.type = 'button';
  button.textContent = 'Start exploring';
  let started = false;
  button.addEventListener('click', () => {
    if (started) return;
    started = true;
    busy = true;
    app.innerHTML = '';
    unlockAudio();
    runSession(app, storage, new Date(), { onDone, onChange: restart });
  });

  screen.append(identity, renderWorldMap(state), progress, button);
  app.append(screen);
}

function refreshIfNewDay() {
  if (needsRefresh(renderedDate, new Date(), busy)) start();
}

if (typeof document !== 'undefined') {
  storage = getStorage();
  consumeSheetHash(storage, window);
  requestPersistence();
  start();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refreshIfNewDay();
  });
  window.addEventListener('pageshow', refreshIfNewDay);
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
