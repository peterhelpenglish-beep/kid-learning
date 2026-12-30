import { runSession, isLockedToday, isoDateLocal, needsRefresh } from './session.js';
import { unlockAudio, getAudioSettings, setAudioSettings, startMusic, stopMusic, say } from './speech.js';
import { flush } from './sync.js';
import { getSheetUrl, saveSheetUrl, readSheetFromHash } from './config.js';
import { attachParentAccess, openParentForm } from './parent.js';
import { loadState } from './state.js';
import { adoptExistingPlayer } from './placement.js';
import { showFirstRun, runPlacement } from './placement-ui.js';
import { renderRobot } from './robot.js';
import { levelForXp, armorForLevel, xpToNext } from './levels.js';

const WORLDS = [
  { name: 'Leafy Valley', emoji: '🌳', detail: 'Counting, colours & little creatures', week: 'WORLD 01', scene: 'valley' },
  { name: 'Pebble River', emoji: '💧', detail: 'Numbers, adding & first letters', week: 'WORLD 02', scene: 'river' },
  { name: 'Fossil Garden', emoji: '🦴', detail: 'ABC sounds, shapes & patterns', week: 'WORLD 03', scene: 'fossil' },
  { name: 'Rainbow Sky Island', emoji: '🌈', detail: 'Little words & big discoveries', week: 'WORLD 04', scene: 'rainbow' },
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

function el(tag, className = '', text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(className, text, onClick, label = '') {
  const node = el('button', className, text);
  node.type = 'button';
  if (label) node.setAttribute('aria-label', label);
  node.addEventListener('click', onClick);
  return node;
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

function addDino(parent, className, armor) {
  const box = el('div', className);
  box.innerHTML = renderRobot(armor);
  return box;
}

function renderWorldMap(state, activeIndex, onWorldTap) {
  const map = el('section', 'world-map');
  map.setAttribute('aria-label', 'Dino’s adventure map');
  const headingRow = el('div', 'section-heading-row');
  const heading = el('div', 'section-heading', 'Choose a world');
  const sub = el('div', 'section-kicker', 'YOUR EXPLORATION MAP');
  headingRow.append(heading, sub);

  const route = el('div', 'world-grid');
  WORLDS.forEach((world, index) => {
    const current = index === activeIndex;
    const visited = index < activeIndex;
    const card = button(
      `world-card world-${world.scene}${current ? ' current' : ''}${visited ? ' visited' : ''}${index > activeIndex ? ' locked' : ''}`,
      '',
      () => onWorldTap(index),
      `${world.name}, ${current ? 'current world' : visited ? 'explored' : 'locked'}`
    );
    card.disabled = index > activeIndex;
    const art = el('div', 'world-art');
    art.append(el('span', 'world-sun'), el('span', 'world-hill hill-back'), el('span', 'world-hill hill-front'), el('span', 'world-landmark', world.emoji));
    const label = el('div', 'world-label');
    const number = el('span', 'world-number', String(index + 1).padStart(2, '0'));
    const name = el('strong', 'world-name', world.name);
    const detail = el('span', 'world-detail', world.detail);
    const status = el('span', 'world-state', current ? '▶  PLAY THIS WORLD' : visited ? '✓  EXPLORED' : '🔒  COMING SOON');
    label.append(number, name, detail, status);
    card.append(art, label);
    if (current) card.append(el('span', 'world-glow'));
    route.append(card);
  });
  map.append(headingRow, route);
  return map;
}

function openPanel(root, titleText, content, wide = false) {
  const backdrop = el('div', 'overlay-backdrop');
  const panel = el('section', `feature-panel${wide ? ' feature-panel-wide' : ''}`);
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  const header = el('div', 'feature-panel-header');
  const title = el('h2', 'feature-panel-title', titleText);
  const close = button('close-button', '✕', () => backdrop.remove(), 'Close panel');
  header.append(title, close);
  panel.append(header, content);
  backdrop.append(panel);
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) backdrop.remove();
  });
  root.append(backdrop);
  close.focus();
  return backdrop;
}

function openAudioPanel(root) {
  const settings = getAudioSettings();
  const body = el('div', 'audio-settings');
  body.append(el('p', 'panel-intro', 'Make Dino’s world sound just right.'));
  const labels = [
    ['music', 'Background music', 'Gentle adventure soundtrack'],
    ['sfx', 'Game sounds', 'Pops, sparkles and reward sounds'],
    ['voice', 'Dino’s voice', 'Spoken prompts and encouragement'],
  ];
  labels.forEach(([key, title, detail]) => {
    const row = el('div', 'audio-setting-row');
    const copy = el('div', 'audio-setting-copy');
    copy.append(el('strong', '', title), el('span', '', detail));
    const toggle = button(`toggle-switch${settings[key] ? ' on' : ''}`, settings[key] ? 'ON' : 'OFF', () => {
      const next = !getAudioSettings()[key];
      setAudioSettings({ [key]: next });
      toggle.classList.toggle('on', next);
      toggle.textContent = next ? 'ON' : 'OFF';
      if (key === 'music') {
        if (next) { unlockAudio(); startMusic(); }
        else stopMusic();
      }
      if (key === 'voice' && next) { unlockAudio(); say('Hello, little explorer!'); }
    });
    toggle.setAttribute('aria-pressed', String(Boolean(settings[key])));
    row.append(copy, toggle);
    body.append(row);
  });
  body.append(el('p', 'audio-footnote', 'For the most natural character voice and a fully produced soundtrack, the app can also use recorded audio files. The current voice uses the best English voice available on the device.'));
  openPanel(root, 'Sound & voice', body);
}

function openDinoPanel(root, state) {
  const level = levelForXp(state.xp);
  const body = el('div', 'dino-panel-body');
  const hero = el('div', 'dino-panel-hero');
  hero.append(addDino(null, 'dino-panel-character', armorForLevel(level)));
  const description = el('div', 'dino-panel-copy');
  description.append(
    el('div', 'section-kicker', 'YOUR ADVENTURE PARTNER'),
    el('h3', '', 'Meet your Dino'),
    el('p', '', 'Every little adventure helps Dino grow. New explorer looks unlock as you collect experience.')
  );
  hero.append(description);
  body.append(hero);
  const wardrobe = el('div', 'wardrobe-grid');
  const outfits = [
    ['training', 'Starter explorer', 1, '🧭'],
    ['gold', 'Golden explorer', 2, '✨'],
    ['night', 'Moon explorer', 3, '🌙'],
    ['space', 'Space explorer', 4, '🚀'],
    ['knight', 'Brave explorer', 5, '🛡️'],
    ['badge', 'Star explorer', 6, '🏅'],
  ];
  outfits.forEach(([armor, name, unlock, symbol]) => {
    const tile = el('div', `wardrobe-tile${level >= unlock ? ' unlocked' : ' locked'}`);
    tile.append(el('span', 'wardrobe-symbol', symbol), el('strong', '', name), el('small', '', level >= unlock ? 'Unlocked' : `Unlock at level ${unlock}`));
    wardrobe.append(tile);
  });
  body.append(wardrobe);
  openPanel(root, 'My Dino', body, true);
}

function openStickerPanel(root, state) {
  const body = el('div', 'sticker-panel-body');
  body.append(el('p', 'panel-intro', 'A little keepsake for every adventure. Keep exploring to fill the album!'));
  const stickers = [
    ['🦋', 'Butterfly', 2], ['🍎', 'Apple', 4], ['🐚', 'Shell', 6], ['🌼', 'Flower', 8],
    ['🦕', 'Dino friend', 10], ['🐞', 'Ladybug', 12], ['💎', 'Gem', 14], ['🌈', 'Rainbow', 16],
    ['🪨', 'Shiny pebble', 18], ['🦴', 'Fossil', 20], ['🪺', 'Egg', 22], ['⭐', 'Golden star', 24],
  ];
  const grid = el('div', 'sticker-grid');
  stickers.forEach(([icon, name, unlock]) => {
    const open = state.stars >= unlock;
    const tile = el('div', `sticker-tile${open ? ' earned' : ' locked'}`);
    tile.append(el('span', 'sticker-icon', open ? icon : '🔒'), el('strong', '', open ? name : 'Mystery sticker'), el('small', '', open ? 'Collected!' : `${unlock} stars`));
    grid.append(tile);
  });
  body.append(grid);
  openPanel(root, 'Sticker album', body, true);
}

function openProgressPanel(root, state) {
  const body = el('div', 'progress-panel-body');
  const level = levelForXp(state.xp);
  const next = xpToNext(state.xp);
  const percent = next.need > 0 ? Math.min(100, Math.round((next.have / next.need) * 100)) : 100;
  const stats = el('div', 'stats-grid');
  [
    ['⭐', state.stars, 'Stars collected'],
    ['🗺️', state.sessions, 'Adventures'],
    ['🔥', state.streak, 'Day streak'],
    ['🧭', level, 'Explorer level'],
  ].forEach(([icon, value, label]) => {
    const card = el('div', 'stat-card');
    card.append(el('span', 'stat-icon', icon), el('strong', 'stat-value', String(value)), el('span', 'stat-label', label));
    stats.append(card);
  });
  const xpCard = el('div', 'xp-card');
  const xpHead = el('div', 'xp-head');
  xpHead.append(el('strong', '', `Level ${level}`), el('span', '', `${next.have} / ${next.need} XP`));
  const track = el('div', 'xp-track');
  const fill = el('div', 'xp-fill');
  fill.style.width = `${percent}%`;
  track.append(fill);
  xpCard.append(xpHead, track, el('p', '', 'Every completed adventure adds experience. You’re doing great!'));
  body.append(stats, xpCard);
  openPanel(root, 'Your progress', body);
}

function renderHome(app, state) {
  const level = levelForXp(state.xp);
  const currentWorld = worldIndexForSessions(state.sessions);
  const root = el('div', 'app-shell');
  const topbar = el('header', 'topbar');

  const profile = el('div', 'profile-pill');
  const profileDino = addDino(null, 'profile-dino', armorForLevel(level));
  const profileCopy = el('div', 'profile-copy');
  profileCopy.append(el('span', 'profile-eyebrow', 'LITTLE EXPLORER'), el('strong', 'profile-level', `Level ${level} explorer`));
  profile.append(profileDino, profileCopy);
  const xp = xpToNext(state.xp);
  const xpWrap = el('div', 'profile-xp');
  const xpTrack = el('div', 'mini-xp-track');
  const xpFill = el('div', 'mini-xp-fill');
  xpFill.style.width = `${xp.need ? Math.min(100, Math.round((xp.have / xp.need) * 100)) : 100}%`;
  xpTrack.append(xpFill);
  xpWrap.append(xpTrack, el('span', '', `${xp.have} / ${xp.need} XP`));
  profile.append(xpWrap);

  const brand = el('div', 'brand-lockup');
  brand.append(el('div', 'brand-kicker', 'LEARN  •  PLAY  •  EXPLORE'), el('div', 'brand-name', 'DINO <span>ADVENTURER</span>'));
  const brandTitle = brand.querySelector('.brand-name');
  brandTitle.innerHTML = 'DINO <span>ADVENTURER</span>';

  const resources = el('div', 'topbar-actions');
  const stars = el('div', 'resource-pill');
  stars.append(el('span', 'resource-icon', '⭐'), el('strong', '', String(state.stars)), el('small', '', 'STARS'));
  const audio = button('icon-button sound-button', '♫', () => openAudioPanel(root), 'Sound settings');
  const parent = button('icon-button parent-button', '⚙', () => openParentForm(app, storage, Math.random, restart), 'Parent settings');
  resources.append(stars, audio, parent);
  topbar.append(profile, brand, resources);

  const content = el('main', 'home-layout');
  const left = el('section', 'home-main-column');
  const hero = el('section', 'hero-panel');
  const heroArt = el('div', 'hero-art');
  heroArt.setAttribute('aria-hidden', 'true');
  const horizon = el('div', 'hero-horizon');
  const heroCopy = el('div', 'hero-copy');
  const greeting = el('div', 'hero-tag', '🌿  TODAY’S ADVENTURE');
  const title = el('h1', 'hero-title');
  title.textContent = 'Ready for a dino-sized adventure?';
  const subtitle = el('p', 'hero-subtitle');
  subtitle.textContent = 'A little play, a big discovery. Let’s explore together!';
  const speech = el('div', 'dino-speech', 'Hi, explorer! I found something wonderful. Come and see!');
  const action = button('primary-play-button', '', () => startAdventure(app), 'Start today’s adventure');
  const actionIcon = el('span', 'play-icon', '▶');
  const actionCopy = el('span', 'play-copy');
  actionCopy.append(el('strong', '', 'Start today’s adventure'), el('small', '', 'A gentle 5-minute journey'));
  action.append(actionIcon, actionCopy, el('span', 'button-spark', '✦'));
  heroCopy.append(greeting, title, subtitle, speech, action);
  const heroDino = addDino(null, 'hero-dino', armorForLevel(level));
  heroDino.setAttribute('aria-label', 'Dino the friendly explorer');
  attachParentAccess(heroDino, app, storage, restart);
  hero.append(heroArt, horizon, heroCopy, heroDino);
  left.append(hero);

  const map = renderWorldMap(state, currentWorld, (index) => {
    if (index === currentWorld) startAdventure(app);
    else if (index < currentWorld) say(`You already explored ${WORLDS[index].name}. Great memory!`);
  });
  left.append(map);

  const side = el('aside', 'home-side-column');
  const mission = el('section', 'mission-panel');
  const missionHead = el('div', 'mission-head');
  missionHead.append(el('div', 'mission-kicker', 'YOUR 5-MINUTE QUEST'), el('h2', 'mission-title', 'Today’s mission'));
  missionHead.append(el('div', 'mission-clock', '⏱  5 MIN'));
  const progressCount = Math.min(3, Number(state.todayProgress && state.todayProgress.done) || 0);
  const missionTrack = el('div', 'mission-progress-track');
  const missionFill = el('div', 'mission-progress-fill');
  missionFill.style.width = `${Math.round((progressCount / 3) * 100)}%`;
  missionTrack.append(missionFill);
  const missionList = el('div', 'mission-list');
  const missions = [
    ['🔢', 'Count & Pop', 'Find and count dino eggs'],
    ['🍎', 'Feed Dino', 'Help Dino with little sums'],
    ['🦖', 'Collect stars', 'Celebrate every try'],
  ];
  missions.forEach(([icon, name, detail], index) => {
    const done = index < progressCount;
    const row = el('div', `mission-item${done ? ' done' : ''}`);
    row.append(el('span', 'mission-icon', icon));
    const copy = el('span', 'mission-copy');
    copy.append(el('strong', '', name), el('small', '', detail));
    row.append(copy, el('span', 'mission-check', done ? '✓' : '○'));
    missionList.append(row);
  });
  mission.append(missionHead, missionTrack, missionList);
  const collection = el('section', 'collection-card');
  collection.append(el('span', 'collection-art', '🎒'), el('div', 'collection-copy', 'Every adventure brings a new surprise!'), button('text-link-button', 'Open sticker album  →', () => openStickerPanel(root, state)));
  side.append(mission, collection);
  content.append(left, side);

  const nav = el('nav', 'bottom-dock');
  nav.setAttribute('aria-label', 'Main navigation');
  const navItems = [
    ['🧭', 'Explore', () => start()],
    ['🦖', 'My Dino', () => openDinoPanel(root, state)],
    ['📖', 'Stickers', () => openStickerPanel(root, state)],
    ['📊', 'Progress', () => openProgressPanel(root, state)],
    ['🔐', 'Parents', () => openParentForm(app, storage, Math.random, restart)],
  ];
  navItems.forEach(([icon, label, handler], index) => {
    const item = button(`dock-item${index === 0 ? ' active' : ''}`, '', handler, label);
    item.append(el('span', 'dock-icon', icon), el('span', 'dock-label', label));
    nav.append(item);
  });

  root.append(topbar, content, nav);
  app.innerHTML = '';
  app.append(root);
}

function startAdventure(app) {
  if (busy) return;
  busy = true;
  unlockAudio();
  startMusic();
  app.innerHTML = '';
  runSession(app, storage, new Date(), {
    onDone: () => {
      busy = false;
      syncQuietly(storage);
    },
    onChange: restart,
  });
}

export function start() {
  const app = document.getElementById('app');
  if (!app) return;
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
      startMusic();
      runPlacement(app, storage, new Date(), () => {
        busy = false;
        placedThisLoad = true;
        start();
      });
    }, () => openParentForm(app, storage, Math.random, restart));
    return;
  }

  const state = loadState(storage);
  renderHome(app, state);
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
