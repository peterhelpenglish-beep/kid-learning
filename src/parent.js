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

function levelSelect(options) {
  const select = el('select', 'pf-select');
  options.forEach(({ label, level }) => {
    const option = el('option', '', label);
    option.value = String(level);
    select.append(option);
  });
  select.value = String(options[0].level);
  return select;
}

let current = null;

// onChange runs once on Close if the placement was changed here.
export function openParentForm(host, storage, rng = Math.random, onChange = null) {
  if (current) current.remove();
  const overlay = el('div', 'parent-form');
  const panel = el('div', 'pf-panel');
  overlay.append(panel);
  host.append(overlay);
  current = overlay;
  let changed = false;
  const close = button('pf-close', 'Close', () => {
    overlay.remove();
    if (changed && onChange) onChange();
  });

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

  function showUrl() {
    const url = field('pf-url', 'https://script.google.com/...', 'url');
    const status = el('div', 'pf-status', '');
    const save = button('pf-save', 'Save', () => {
      const value = String(url.value).trim();
      status.textContent = isValidSheetUrl(value) && saveSheetUrl(storage, value) ? 'Saved' : 'Invalid link';
    });
    const countSelect = levelSelect(PARENT_COUNT_LEVELS);
    const addSelect = levelSelect(PARENT_ADD_LEVELS);
    const levelStatus = el('div', 'pf-status pf-level-status', '');
    const saveLevels = button('pf-level-save', 'Lưu mức', () => {
      savePlacement(storage, 'parent', { count: Number(countSelect.value), feed: Number(addSelect.value) }, isoDateLocal(new Date()));
      changed = true;
      levelStatus.textContent = 'Đã lưu';
    });
    const redo = button('pf-redo', 'Làm lại chẩn đoán', () => {
      saveState(storage, { ...loadState(storage), placement: null });
      changed = true;
      levelStatus.textContent = 'Bé sẽ chơi chẩn đoán lại';
    });
    panel.innerHTML = '';
    const actions = el('div', 'pf-actions');
    actions.append(save);
    const levelActions = el('div', 'pf-actions');
    levelActions.append(saveLevels);
    panel.append(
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
