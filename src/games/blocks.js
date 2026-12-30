import { el, numberWord } from './common.js';

export const ROW_SIZE = 5;
// Ten distinct hues that stay apart for common colour blindness; the dark numeral is always printed too, so colour is never the only cue.
const COLOURS = ['#4aa3e8', '#b48be0', '#f48fb1', '#c49a6c', '#9db4c8', '#aedc3c', '#f2c230', '#ff8a73', '#8f9be0', '#e86bd6'];
// At least 4.5:1 against every colour above.
export const NUMERAL_COLOUR = '#14213d';

export function blockColour(n) {
  return n >= 1 ? COLOURS[(n - 1) % 10] : '#9e9e9e';
}

// Cells are [row, col]; row 0 is the bottom row, filled left to right before the next row starts.
export function layout(n) {
  return Array.from({ length: Math.max(0, n) }, (_, i) => [Math.floor(i / ROW_SIZE), i % ROW_SIZE]);
}

export function renderStack(n, { onCube, numeral = true, glyph, unit = ['block', 'blocks'] } = {}) {
  const colour = blockColour(n);
  const rows = Math.max(1, Math.ceil(n / ROW_SIZE));
  const stack = el('div', 'block-stack');
  stack.dataset.count = String(n);
  stack.setAttribute('role', onCube ? 'group' : 'img');
  stack.setAttribute('aria-label', `${n} ${n === 1 ? unit[0] : unit[1]}`);
  if (numeral) {
    const label = el('div', 'block-numeral', String(n));
    label.style.color = NUMERAL_COLOUR;
    label.style.background = colour;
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
