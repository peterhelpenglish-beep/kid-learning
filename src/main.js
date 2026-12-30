import { runSession } from './session.js';

export function start() {
  const app = document.getElementById('app');
  app.innerHTML = '';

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
    runSession(app, window.localStorage, new Date());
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
