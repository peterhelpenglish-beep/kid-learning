import { el } from './games/common.js';
import { isValidSheetUrl, saveSheetUrl } from './config.js';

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

let current = null;

export function openParentForm(host, storage, rng = Math.random) {
  if (current) current.remove();
  const overlay = el('div', 'parent-form');
  const panel = el('div', 'pf-panel');
  overlay.append(panel);
  host.append(overlay);
  current = overlay;
  const close = button('pf-close', 'Close', () => overlay.remove());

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
    panel.innerHTML = '';
    const actions = el('div', 'pf-actions');
    actions.append(save);
    panel.append(url, status, actions, close);
  }

  showGate();
  return overlay;
}

export function attachParentAccess(node, host, storage) {
  attachLongPress(node, () => openParentForm(host, storage));
}
