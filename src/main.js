import { runSession, isLockedToday } from './session.js';
import { unlockAudio } from './speech.js';
import { flush } from './sync.js';
import { SHEET_URL } from './config.js';

function getStorage() {
  try {
    const store = window.localStorage;
    store.getItem('xk.probe');
    return store;
  } catch {
    const mem = new Map();
    return {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => { mem.set(k, String(v)); },
    };
  }
}

function syncQuietly(storage) {
  try {
    if (!SHEET_URL || typeof fetch !== 'function') return;
    flush(storage, fetch.bind(globalThis), SHEET_URL).catch(() => {});
  } catch {
    // sync never affects play
  }
}

export function start() {
  const app = document.getElementById('app');
  app.innerHTML = '';
  const storage = getStorage();
  const onDone = () => syncQuietly(storage);
  syncQuietly(storage);

  if (isLockedToday(storage, new Date())) {
    runSession(app, storage, new Date());
    return;
  }

  const screen = document.createElement('div');
  screen.className = 'screen';

  const title = document.createElement('h1');
  title.className = 'title';
  title.textContent = 'X Learning';

  const button = document.createElement('button');
  button.className = 'btn';
  button.type = 'button';
  button.textContent = 'Start';

  let started = false;
  button.addEventListener('click', () => {
    if (started) return;
    started = true;
    app.innerHTML = '';
    unlockAudio();
    runSession(app, storage, new Date(), { onDone });
  });

  screen.append(title, button);
  app.append(screen);
}

if (typeof document !== 'undefined') {
  start();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
