import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ATLAS, spriteState, frameOffset, renderSprite } from '../src/sprite.js';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url));

test('every app event maps to its sprite state', () => {
  const expected = {
    start: 'wave', waiting: 'idle', question: 'point', puzzle: 'think', correct: 'laugh',
    levelup: 'celebrate', done: 'celebrate', travel: 'walk',
  };
  Object.entries(expected).forEach(([event, state]) => assert.equal(spriteState(event), state));
  ['idle', 'walk', 'laugh', 'wave', 'think', 'point', 'celebrate'].forEach((s) => assert.equal(spriteState(s), s));
  [undefined, 'jump', 'constructor'].forEach((s) => assert.equal(spriteState(s), 'idle'));
});

test('all 8 frame offsets land on their atlas cell', () => {
  const { frames, frameSize, columns, rows } = ATLAS;
  assert.equal(frames.length, 8);
  frames.forEach((frame, i) => {
    const { x, y } = frameOffset(frame);
    // CSS: pixel offset = percent * (image size - box size)
    assert.ok(Math.abs((x / 100) * frameSize * (columns - 1) - (i % 4) * 160) < 1e-6, frame);
    assert.equal((y / 100) * frameSize * (rows - 1), Math.floor(i / 4) * 160, frame);
  });
});

test('the module, the manifest and the real atlas file agree', () => {
  assert.deepEqual(JSON.parse(read('assets/character/sprite-manifest.json')), ATLAS);
  const webp = read(`assets/character/${ATLAS.file}`);
  assert.equal(webp.toString('latin1', 12, 16), 'VP8X');
  assert.equal(webp.readUIntLE(24, 3) + 1, ATLAS.columns * ATLAS.frameSize);
  assert.equal(webp.readUIntLE(27, 3) + 1, ATLAS.rows * ATLAS.frameSize);
});

test('the sprite is decorative and starts walking from the first walk frame', () => {
  assert.match(renderSprite('waiting'), /aria-hidden="true"/);
  assert.match(renderSprite('travel'), /data-state="walk" style="background-position:33\.333% 0%"/);
});

test('reduced motion turns every sprite animation off', () => {
  assert.match(read('styles-m2.css').toString(), /prefers-reduced-motion:reduce\) \{\s*\.dino-sprite,\.dino-outfit \{ animation:none!important; \}/);
});
