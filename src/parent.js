import { el } from './games/common.js';
import { isValidSheetUrl, saveSheetUrl } from './config.js';
import { loadState, saveState, isoDateLocal } from './state.js';
import { PARENT_COUNT_LEVELS, PARENT_ADD_LEVELS, savePlacement } from './placement.js';

export const HOLD_MS = 3000;

export function makeGate(rng = Math.random) {
  const a = 6 + Math.floor(rng() * 4);
  const b = 4 + Math.floor(rng() * 6);
  return { question: `${a} + ${b} = ?`, answer: a + b };
}

// Calls onLong after the node is held for ms; a release, cancel or second finger never restarts it.
export function attachLongPress(node, onLong, ms = HOLD_MS) {
  let timer = null;
  const cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  node.addEventListener('pointerdown', () => {
    if (timer !== null) return;
    timer = setTimeout(() => {
      timer = null;
      onLong();
    }, ms);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((type) => node.addEventListener(type, cancel));
  node.addEventListener('contextmenu', (event) => event.preventDefault());
  if (node.classList) node.classList.add('hold-target');
}

function button(className, text, onClick) {
  const b = el('button', className, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

function field(className, placeholder, mode) {
  const input = el('input', className);
  input.type = 'text';
  input.placeholder = placeholder;
  input.setAttribute('inputmode', mode);
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('autocapitalize', 'off');
  input.setAttribute('autocorrect', 'off');
  input.setAttribute('spellcheck', 'false');
  return input;
}

// Preselects the nearest option at or below the current level; an untouched select keeps the exact current level.
function levelSelect(options, current) {
  const select = el('select', 'pf-select');
  options.forEach(({ label, level }) => {
    const option = el('option', '', label);
    option.value = String(level);
    select.append(option);
  });
  const below = options.filter(({ level }) => level <= current);
  select.value = String((below.length ? below[below.length - 1] : options[0]).level);
  select.initial = select.value;
  select.current = current;
  return select;
}

function chosenLevel(select) {
  return select.value === select.initial ? select.current : Number(select.value);
}

let current = null;

// onChange runs right after the placement is changed here; the form stays on top of the re-rendered screen.
export function openParentForm(host, storage, rng = Math.random, onChange = null) {
  if (current) current.remove();
  const overlay = el('div', 'parent-form');
  const panel = el('div', 'pf-panel');
  overlay.append(panel);
  host.append(overlay);
  current = overlay;
  const close = button('pf-close', 'Đóng', () => overlay.remove());
  const changedPlacement = () => {
    if (!onChange) return;
    onChange();
    overlay.remove();
    host.append(overlay);
  };

  function showGate() {
    const gate = makeGate(rng);
    const question = el('div', 'pf-question', gate.question);
    const answer = field('pf-answer', '?', 'numeric');
    const ok = button('pf-ok', 'OK', () => {
      if (Number(String(answer.value).trim()) === gate.answer) showUrl();
      else showGate();
    });
    panel.innerHTML = '';
    const actions = el('div', 'pf-actions');
    actions.append(ok);
    panel.append(question, answer, actions, close);
  }

  function showParentMode() {
    const state = loadState(storage);
    panel.innerHTML = '';
    const heading = el('div', 'pf-mode-heading', '🦖 Parent Mode');
    const intro = el('p', 'pf-mode-intro', 'Test Dino Adventurer, adjust learning levels and review the child’s progress.');
    const stats = el('div', 'pf-mode-stats');
    [
      ['⭐', state.stars, 'Stars'],
      ['🎮', state.sessions, 'Sessions'],
      ['✨', state.xp, 'XP'],
      ['🔥', state.streak, 'Streak'],
    ].forEach(([icon, value, label]) => {
      const item = el('div', 'pf-mode-stat');
      item.append(el('span', 'pf-mode-stat-icon', icon), el('strong', '', String(value)), el('small', '', label));
      stats.append(item);
    });

    const countSelect = levelSelect(PARENT_COUNT_LEVELS, state.difficulty.count);
    const addSelect = levelSelect(PARENT_ADD_LEVELS, state.difficulty.feed);
    const status = el('div', 'pf-status pf-level-status', '');
    const saveLevels = button('pf-level-save', 'Save learning levels', () => {
      savePlacement(storage, 'parent', { count: chosenLevel(countSelect), feed: chosenLevel(addSelect) }, isoDateLocal(new Date()));
      status.textContent = 'Learning levels saved.';
      overlay.remove();
      if (onChange) onChange();
    });
    const runTest = button('pf-redo', 'Run placement test again', () => {
      saveState(storage, { ...loadState(storage), placement: null });
      status.textContent = 'Placement test will start now.';
      overlay.remove();
      if (onChange) onChange();
    });
    const testHint = el('p', 'pf-mode-hint', 'Testing tools: change difficulty, replay the placement test, and inspect the progress summary. Existing stars, XP and sessions are preserved.');
    const settings = button('pf-mode-settings', 'More parent settings', showUrl);
    const back = button('pf-mode-back', 'Back to child mode', () => overlay.remove());
    panel.append(heading, intro, stats,
      el('div', 'pf-label', 'Counting difficulty'), countSelect,
      el('div', 'pf-label', 'Adding difficulty'), addSelect,
      saveLevels, status, runTest, testHint, settings, back, close);
  }

  function showUrl() {
    const url = field('pf-url', 'https://script.google.com/...', 'url');
    const status = el('div', 'pf-status', '');
    const save = button('pf-save', 'Save', () => {
      const value = String(url.value).trim();
      status.textContent = isValidSheetUrl(value) && saveSheetUrl(storage, value) ? 'Đã lưu' : 'Link không hợp lệ';
    });
    const { difficulty } = loadState(storage);
    const countSelect = levelSelect(PARENT_COUNT_LEVELS, difficulty.count);
    const addSelect = levelSelect(PARENT_ADD_LEVELS, difficulty.feed);
    const levelStatus = el('div', 'pf-status pf-level-status', '');
    const saveLevels = button('pf-level-save', 'Lưu mức', () => {
      savePlacement(storage, 'parent', { count: chosenLevel(countSelect), feed: chosenLevel(addSelect) }, isoDateLocal(new Date()));
      levelStatus.textContent = 'Đã lưu';
      changedPlacement();
    });
    const redo = button('pf-redo', 'Làm lại chẩn đoán', () => {
      saveState(storage, { ...loadState(storage), placement: null });
      const today = isoDateLocal(new Date());
      levelStatus.textContent = loadState(storage).lastSessionDate === today
        ? 'Bé sẽ chơi chẩn đoán từ ngày mai'
        : 'Bé sẽ chơi chẩn đoán lại';
      changedPlacement();
    });
    panel.innerHTML = '';
    const actions = el('div', 'pf-actions');
    actions.append(save);
    const levelActions = el('div', 'pf-actions');
    levelActions.append(saveLevels);
    panel.append(
      button('pf-open-mode', '🦖 Open Parent Mode', showParentMode),
      url, status, actions,
      el('div', 'pf-label', 'Mức đếm'), countSelect,
      el('div', 'pf-label', 'Phép cộng'), addSelect,
      levelActions, levelStatus, redo, close,
    );
  }

  showGate();
  return overlay;
}

export function attachParentAccess(node, host, storage, onChange = null) {
  attachLongPress(node, () => openParentForm(host, storage, Math.random, onChange));
}
