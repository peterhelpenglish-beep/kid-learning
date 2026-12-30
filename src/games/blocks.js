import { el, numberWord } from './common.js';

export const ROW_SIZE = 5;
// Ten distinct hues; the numeral is always printed too, so colour is never the only cue.
const COLOURS = ['#e53935', '#fb8c00', '#f2b705', '#7cb342', '#00897b', '#039be5', '#3949ab', '#8e24aa', '#d81b60', '#6d4c41'];

export function blockColour(n) {
  return n >= 1 ? COLOURS[(n - 1) % 10] : '#9e9e9e';
}

// Cells are [row, col]; row 0 is the bottom row, filled left to right before the next row starts.
export function layout(n) {
  return Array.from({ length: Math.max(0, n) }, (_, i) => [Math.floor(i / ROW_SIZE), i % ROW_SIZE]);
}

export function renderStack(n, { onCube, numeral = true, glyph } = {}) {
  const colour = blockColour(n);
  const rows = Math.max(1, Math.ceil(n / ROW_SIZE));
  const stack = el('div', 'block-stack');
  stack.dataset.count = String(n);
  stack.setAttribute('aria-label', `${n} blocks`);
  if (numeral) {
    const label = el('div', 'block-numeral', String(n));
    label.style.color = colour;
    stack.append(label);
  }
  const grid = el('div', 'block-grid');
  layout(n).forEach(([row, col], index) => {
    const cube = el(onCube ? 'button' : 'span', 'block');
    if (onCube) {
      cube.type = 'button';
      cube.setAttribute('aria-label', 'Block');
      cube.addEventListener('click', () => onCube(index, cube));
    }
    cube.style.background = colour;
    if (glyph) cube.textContent = glyph;
    cube.style.gridRow = String(rows - row);
    cube.style.gridColumn = String(col + 1);
    grid.append(cube);
  });
  stack.append(grid);
  return stack;
}

// Speaks the running count: just n, or from..n as one run ("three, four, five").
export function countAloud(n, say, from = n) {
  const words = [];
  for (let i = from; i <= n; i += 1) words.push(numberWord(i));
  say(words.join(', '));
}
