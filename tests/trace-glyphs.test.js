import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import * as glyphs from '../src/games/trace-glyphs.js';
import { getTraceProgress } from '../src/games/trace-shapes.js';
import { installFakeDom, findAll, makeContainer } from './helpers/fake-dom.js';

const DIGITS = [...'0123456789'];
const CAPITALS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const SMALL = [...'abcdefghijklmnopqrstuvwxyz'];
const ALL = [...DIGITS, ...CAPITALS, ...SMALL];
const MIRROR_PRONE = [...'bdpq692SZN'];
const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('every digit and letter has strokes of at least two points inside the box', () => {
  assert.deepEqual(glyphs.GLYPH_CHARS.slice().sort(), ALL.slice().sort());
  for (const ch of ALL) {
    const strokes = glyphs.glyphStrokes(ch);
    assert.ok(strokes.length >= 1, ch);
    for (const path of strokes) {
      assert.ok(path.length >= 2, `${ch} stroke has ${path.length} points`);
      path.forEach(([x, y]) => assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 100, `${ch} point ${x},${y}`));
    }
  }
});

test('stroke points are evenly close so the finger can follow them', () => {
  for (const ch of ALL) {
    for (const path of glyphs.glyphStrokes(ch)) {
      for (let i = 1; i < path.length; i += 1) {
        const gap = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
        assert.ok(gap > 0 && gap <= 4.01, `${ch} gap ${gap}`);
      }
    }
  }
});

test('every stroke shows its first point as the start dot with an arrow pointing the writing way', () => {
  for (const ch of ALL) {
    for (const path of glyphs.glyphStrokes(ch)) {
      const marker = glyphs.strokeMarker(path);
      assert.deepEqual(marker.start, path[0], ch);
      assert.equal(marker.arrow.length, 3);
      const tip = marker.arrow[0];
      const ahead = path[Math.min(4, path.length - 1)];
      const before = Math.hypot(path[0][0] - ahead[0], path[0][1] - ahead[1]);
      const after = Math.hypot(tip[0] - ahead[0], tip[1] - ahead[1]);
      assert.ok(after < before + 1e-9 || before < 1, `${ch} arrow does not lead along the stroke`);
    }
  }
  MIRROR_PRONE.forEach((ch) => assert.ok(glyphs.glyphStrokes(ch).length >= 1));
});

test('known glyphs are written top to bottom and left to right', () => {
  const first = (ch, n = 0) => glyphs.glyphStrokes(ch)[n][0];
  const last = (ch, n = 0) => { const s = glyphs.glyphStrokes(ch)[n]; return s[s.length - 1]; };
  assert.ok(first('1')[1] < last('1')[1], '1 goes down');
  assert.ok(first('L')[1] < last('L')[1], 'L starts at the top');
  assert.ok(first('T', 0)[0] < last('T', 0)[0], 'T bar goes left to right');
  assert.equal(glyphs.glyphStrokes('T').length, 2);
  assert.equal(glyphs.glyphStrokes('A').length, 3);
  assert.ok(first('b')[1] < last('b')[1], 'b stem goes down');
  assert.ok(first('d', 1)[1] < last('d', 1)[1], 'd stem goes down');
});

test('round glyphs end near their start where the loop is meant to close', () => {
  const gap = (path) => Math.hypot(path[0][0] - path[path.length - 1][0], path[0][1] - path[path.length - 1][1]);
  ['0', 'O', 'o', '8'].forEach((ch) => assert.ok(gap(glyphs.glyphStrokes(ch)[0]) < 5, `${ch} loop is closed`));
  assert.ok(gap(glyphs.glyphStrokes('Q')[0]) < 5, 'Q loop is closed');
  const six = glyphs.glyphStrokes('6')[0];
  assert.ok(Math.hypot(six[six.length - 1][0] - 27, six[six.length - 1][1] - 68) < 5, '6 loop returns to the stem');
});

test('the loops of 8 and 9 cover all four quadrants of each ring', () => {
  const quadrants = (path, [cx, cy, rx, ry]) => {
    const found = new Set();
    path.forEach(([x, y]) => {
      const radius = Math.hypot((x - cx) / rx, (y - cy) / ry);
      if (radius > 0.85 && radius < 1.15) found.add(`${x >= cx ? 'right' : 'left'}-${y >= cy ? 'lower' : 'upper'}`);
    });
    return found.size;
  };
  const [eight] = glyphs.glyphStrokes('8');
  assert.equal(quadrants(eight, [50, 30, 22, 20]), 4, '8 top loop');
  assert.equal(quadrants(eight, [50, 70, 25, 20]), 4, '8 bottom loop');
  assert.equal(quadrants(glyphs.glyphStrokes('9')[0], [50, 32, 23, 22]), 4, '9 loop');
  const nine = glyphs.glyphStrokes('9')[0];
  assert.ok(nine[0][0] > 60, '9 starts at the right of its loop');
});

test('level picks the pool: simple, more digits and letters, full set, then lowercase', () => {
  const simple = [...'17LITOC0'];
  assert.deepEqual(glyphs.glyphPool(1).slice().sort(), simple.slice().sort());
  assert.deepEqual(glyphs.glyphPool(2), glyphs.glyphPool(1));
  const mid = glyphs.glyphPool(3);
  [...simple, ...DIGITS, ...'EFHVUS'].forEach((ch) => assert.ok(mid.includes(ch), ch));
  assert.ok(!mid.includes('B') && !mid.includes('a'));
  assert.deepEqual(glyphs.glyphPool(5), mid);
  assert.deepEqual(glyphs.glyphPool(6).slice().sort(), [...DIGITS, ...CAPITALS].sort());
  assert.deepEqual(glyphs.glyphPool(7).slice().sort(), ALL.slice().sort());
  assert.deepEqual(glyphs.glyphPool(10), glyphs.glyphPool(7));
});

test('rounds come from the level pool, avoid repeats and carry the English prompt', () => {
  for (let level = 1; level <= 10; level += 1) {
    const rng = seeded(level * 7);
    const seen = [];
    for (let n = 0; n < 6; n += 1) {
      const round = glyphs.makeRound(level, rng, seen);
      assert.ok(glyphs.glyphPool(level).includes(round.char));
      assert.ok(!seen.includes(round.char), `${round.char} repeated`);
      assert.deepEqual(round.strokes, glyphs.glyphStrokes(round.char));
      seen.push(round.char);
    }
  }
  assert.equal(glyphs.promptFor('3'), 'Trace the number 3');
  assert.equal(glyphs.promptFor('B'), 'Trace the letter B');
  assert.equal(glyphs.promptFor('b'), 'Trace the small letter b');
});

test('progress logic from trace shapes follows a glyph stroke', () => {
  const [path] = glyphs.glyphStrokes('L');
  let progress = 0;
  path.forEach(([x, y]) => { progress = getTraceProgress(path, progress, x, y, 14); });
  assert.ok(progress >= path.length - 1);
});

let restore;
beforeEach(() => {
  restore = installFakeDom();
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
});
afterEach(() => {
  mock.timers.reset();
  restore();
});

const one = (root, cls) => findAll(root, cls)[0];
const at = ([x, y]) => ({ clientX: x, clientY: y });
function traceGlyph(container) {
  const char = /(\S)$/.exec(one(container, 'cp-prompt').textContent)[1];
  const canvas = one(container, 'trace-canvas');
  glyphs.glyphStrokes(char).forEach((path) => {
    mock.timers.tick(400);
    canvas.fire('pointerdown', at(path[0]));
    path.forEach((p) => canvas.fire('pointermove', at(p)));
    canvas.fire('pointerup');
  });
  return char;
}

test('the start dot and arrow are drawn at the next stroke after a stroke is finished', () => {
  const container = makeContainer();
  const pool = glyphs.glyphPool(1);
  mock.method(Math, 'random', () => (pool.indexOf('T') + 0.5) / pool.length);
  let handle;
  try { handle = glyphs.play(container, 1, () => {}); } finally { Math.random.mock.restore(); }
  assert.match(one(container, 'cp-prompt').textContent, /T$/);
  const strokes = glyphs.glyphStrokes('T');
  const startAt = (p) => new RegExp(`class="trace-start" cx="${p[0]}" cy="${p[1]}"`);
  const canvas = one(container, 'trace-canvas');
  assert.match(canvas.innerHTML, startAt(strokes[0][0]));
  assert.match(canvas.innerHTML, /class="trace-arrow"/);
  canvas.fire('pointerdown', at(strokes[0][0]));
  strokes[0].forEach((p) => canvas.fire('pointermove', at(p)));
  canvas.fire('pointerup');
  assert.match(canvas.innerHTML, startAt(strokes[1][0]));
  assert.match(canvas.innerHTML, /class="trace-arrow"/);
  assert.equal(handle.stop().stars, 0, 'a round is only complete after its last stroke');
});

test('stop() clears timers: no next round, no speech, no onDone', () => {
  const container = makeContainer();
  let done = 0;
  const handle = glyphs.play(container, 3, () => { done += 1; });
  traceGlyph(container);
  const prompt = one(container, 'cp-prompt').textContent;
  assert.deepEqual(handle.stop(), { correct: 1, total: 1, stars: 1 });
  mock.timers.tick(10000);
  assert.equal(done, 0);
  assert.equal(one(container, 'cp-prompt').textContent, prompt);
});

test('onDone fires exactly once with every star after six traced rounds', () => {
  const container = makeContainer();
  const results = [];
  const handle = glyphs.play(container, 3, (r) => results.push(r));
  for (let round = 0; round < 6; round += 1) {
    traceGlyph(container);
    mock.timers.tick(6000);
  }
  mock.timers.tick(10000);
  assert.deepEqual(results, [{ correct: 6, total: 6, stars: 6 }]);
  assert.deepEqual(handle.stop(), { correct: 6, total: 6, stars: 6 });
  assert.equal(results.length, 1);
});

test('lifting the finger keeps progress and pressing the glowing dot resumes', () => {
  const container = makeContainer();
  const handle = glyphs.play(container, 1, () => {});
  const char = /(\S)$/.exec(one(container, 'cp-prompt').textContent)[1];
  const strokes = glyphs.glyphStrokes(char);
  const canvas = one(container, 'trace-canvas');
  const path = strokes[0];
  canvas.fire('pointerdown', at(path[0]));
  for (let i = 0; i <= 5; i += 1) canvas.fire('pointermove', at(path[i]));
  canvas.fire('pointerup');
  mock.timers.tick(400);
  canvas.fire('pointerdown', at(path[0]));
  canvas.fire('pointermove', at(path[path.length - 1]));
  canvas.fire('pointerup');
  mock.timers.tick(400);
  canvas.fire('pointerdown', at(path[6]));
  path.slice(6).forEach((p) => canvas.fire('pointermove', at(p)));
  canvas.fire('pointerup');
  strokes.slice(1).forEach((rest) => {
    mock.timers.tick(400);
    canvas.fire('pointerdown', at(rest[0]));
    rest.forEach((p) => canvas.fire('pointermove', at(p)));
    canvas.fire('pointerup');
  });
  assert.equal(handle.stop().stars, 1);
});

test('a plain tap on the dot of i and j completes that very short stroke', () => {
  for (const ch of 'ij') {
    const strokes = glyphs.glyphStrokes(ch);
    const dot = strokes[strokes.length - 1];
    assert.ok(glyphs.isTapStroke(dot), `${ch} dot is a tap stroke`);
    assert.ok(!glyphs.isTapStroke(strokes[0]), `${ch} stem is not`);
  }
  const container = makeContainer();
  const pool = glyphs.glyphPool(7);
  mock.method(Math, 'random', () => (pool.indexOf('i') + 0.5) / pool.length);
  let handle;
  try { handle = glyphs.play(container, 7, () => {}); } finally { Math.random.mock.restore(); }
  assert.match(one(container, 'cp-prompt').textContent, /i$/);
  const [stem, dot] = glyphs.glyphStrokes('i');
  const canvas = one(container, 'trace-canvas');
  canvas.fire('pointerdown', at(stem[0]));
  stem.forEach((p) => canvas.fire('pointermove', at(p)));
  canvas.fire('pointerup');
  mock.timers.tick(400);
  canvas.fire('pointerdown', at(dot[0]));
  canvas.fire('pointerup');
  assert.equal(handle.stop().stars, 1);
});
