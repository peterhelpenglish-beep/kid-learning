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
// If saving fails, do not ask the child for the diagnosis again within this page load.
let placedThisLoad = false;

function restart() {
  placedThisLoad = false;
  start();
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

  const screen = document.createElement('div');
  screen.className = 'screen';

  const title = document.createElement('h1');
  title.className = 'title';
  title.textContent = 'X Learning';
  attachParentAccess(title, app, storage, restart);

  const button = document.createElement('button');
  button.className = 'btn';
  button.type = 'button';
  button.textContent = 'Start';

  let started = false;
  button.addEventListener('click', () => {
    if (started) return;
    started = true;
    busy = true;
    app.innerHTML = '';
    unlockAudio();
    runSession(app, storage, new Date(), { onDone, onChange: restart });
  });

  screen.append(title, button);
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
