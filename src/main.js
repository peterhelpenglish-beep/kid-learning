import { runSession, isLockedToday, isoDateLocal, needsRefresh } from './session.js';
import { unlockAudio } from './speech.js';
import { flush } from './sync.js';
import { getSheetUrl, saveSheetUrl, readSheetFromHash } from './config.js';
import { attachParentAccess, openParentForm } from './parent.js';
import { loadState } from './state.js';
import { adoptExistingPlayer } from './placement.js';
import { showFirstRun, runPlacement } from './placement-ui.js';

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

function dinoMarkup(className = 'dino-mark') {
  return '<div class="' + className + '"><svg viewBox="0 0 200 246" aria-hidden="true"><ellipse cx="100" cy="178" rx="66" ry="57" fill="#7BBC84"/><ellipse cx="100" cy="104" rx="72" ry="64" fill="#81C68A" stroke="#356B4D" stroke-width="4"/><path d="M42 59L59 27 78 63M78 49L101 15 119 60M119 58L143 30 151 76" fill="#EAB66B" stroke="#356B4D" stroke-width="4"/><ellipse cx="74" cy="98" rx="11" ry="14" fill="#fff"/><ellipse cx="122" cy="98" rx="11" ry="14" fill="#fff"/><circle cx="77" cy="102" r="5" fill="#263D36"/><circle cx="125" cy="102" r="5" fill="#263D36"/><path d="M91 126Q105 136 119 125" fill="none" stroke="#356B4D" stroke-width="4" stroke-linecap="round"/></svg></div>';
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
  const screen = document.createElement('div');
  screen.className = 'screen home-screen';
  const identity = document.createElement('div');
  identity.className = 'brand';
  identity.innerHTML = dinoMarkup() + '<div><h1 class="title">Dino Adventurer</h1><p class="subtitle">Little steps, big discoveries!</p></div>';
  attachParentAccess(identity, app, storage, restart);

  const progress = document.createElement('p');
  progress.className = 'subtitle';
  progress.textContent = '★ ' + state.stars + '  ·  Explorer level ' + (Math.floor(state.xp / 30) + 1);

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
  screen.append(identity, progress, button);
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
