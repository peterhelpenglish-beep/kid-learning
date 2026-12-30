import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { layout, blockColour, renderStack, countAloud } from '../src/games/blocks.js';
import { installFakeDom, findAll } from './helpers/fake-dom.js';

let restore;
beforeEach(() => { restore = installFakeDom(); });
afterEach(() => { restore(); });

test('layout fills rows of five, bottom row first, left to right', () => {
  assert.deepEqual(layout(0), []);
  assert.deepEqual(layout(3), [[0, 0], [0, 1], [0, 2]]);
  assert.deepEqual(layout(5), [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]]);
  assert.deepEqual(layout(7).slice(5), [[1, 0], [1, 1]]);
  assert.equal(layout(20).length, 20);
  assert.deepEqual(layout(20)[19], [3, 4]);
});

test('layout never repeats a cell and follows index order', () => {
  for (let n = 0; n <= 20; n += 1) {
    const cells = layout(n);
    assert.equal(new Set(cells.map(String)).size, n);
    cells.forEach(([row, col], i) => assert.deepEqual([row, col], [Math.floor(i / 5), i % 5]));
  }
});

test('blockColour gives ten distinct colours for 1-10 and stays defined elsewhere', () => {
  const colours = Array.from({ length: 10 }, (_, i) => blockColour(i + 1));
  assert.equal(new Set(colours).size, 10);
  colours.forEach((c) => assert.match(c, /^#[0-9a-f]{6}$/));
  assert.equal(blockColour(11), blockColour(1));
  assert.match(blockColour(0), /^#[0-9a-f]{6}$/);
});

test('renderStack draws n cubes and always prints the numeral', () => {
  const stack = renderStack(7);
  assert.equal(findAll(stack, 'block').length, 7);
  assert.equal(findAll(stack, 'block-numeral')[0].textContent, '7');
  assert.equal(stack.dataset.count, '7');
  assert.equal(findAll(renderStack(4, { numeral: false }), 'block-numeral').length, 0);
  assert.equal(findAll(renderStack(0), 'block').length, 0);
});

test('renderStack cubes are buttons only when a tap handler is given', () => {
  assert.equal(findAll(renderStack(3), 'block').every((b) => b.tag === 'span'), true);
  const tapped = [];
  const stack = renderStack(3, { onCube: (i, cube) => tapped.push([i, cube.tag]) });
  const cubes = findAll(stack, 'block');
  assert.ok(cubes.every((b) => b.tag === 'button'));
  cubes[2].fire('click');
  cubes[0].fire('click');
  assert.deepEqual(tapped, [[2, 'button'], [0, 'button']]);
});

test('countAloud speaks the running number, or the whole run from a start', () => {
  const said = [];
  countAloud(3, (t) => said.push(t));
  countAloud(5, (t) => said.push(t), 3);
  assert.deepEqual(said, ['three', 'three, four, five']);
});

test('renderStack can print a glyph (for example an emoji) on every cube', () => {
  const stack = renderStack(3, { glyph: '🍎' });
  const cubes = findAll(stack, 'block');
  assert.equal(cubes.length, 3);
  cubes.forEach((c) => assert.equal(c.textContent, '🍎'));
});
