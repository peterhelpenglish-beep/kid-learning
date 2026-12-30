import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { OUTFITS, outfitForLevel } from '../src/outfits.js';
import { armorForLevel } from '../src/levels.js';
import { renderRobot } from '../src/robot.js';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url));
const manifest = JSON.parse(read('assets/character/outfits/outfit-manifest.json'));

test('the module mirrors the outfit manifest and every image exists', () => {
  assert.equal(OUTFITS.length, 6);
  assert.deepEqual(
    OUTFITS.map(({ id, name, level, src }) => ({ id, name, level, src })),
    manifest.outfits.map(({ id, name, unlock_level: level, src }) => ({ id, name, level, src })),
  );
  OUTFITS.forEach((o) => assert.ok(read(o.src).length > 1000, o.src));
});

test('levels 1 to 6 pick their own outfit and higher levels keep the last one', () => {
  [1, 2, 3, 4, 5, 6].forEach((level) => assert.equal(outfitForLevel(level).level, level));
  assert.equal(outfitForLevel(7).level, 6);
  assert.equal(outfitForLevel(99).level, 6);
});

test('missing or invalid levels fall back to the starter explorer', () => {
  [undefined, null, NaN, 'x', 0, -4, {}, Infinity].forEach((v) => {
    assert.equal(outfitForLevel(v).level, 1, String(v));
    assert.equal(armorForLevel(v), 'training', String(v));
  });
});

test('the avatar shows the outfit image for the level and switches after a level-up', () => {
  const before = renderRobot(armorForLevel(1));
  const after = renderRobot(armorForLevel(2));
  assert.ok(before.includes(OUTFITS[0].src));
  assert.ok(after.includes(OUTFITS[1].src));
  assert.notEqual(before, after);
  OUTFITS.forEach((o, i) => assert.ok(renderRobot(armorForLevel(i + 1)).includes(o.src)));
});

test('the outfit is decorative, keeps the event state, and unknown armor starts as explorer', () => {
  const markup = renderRobot('badge', 'correct');
  assert.match(markup, /aria-hidden="true"/);
  assert.match(markup, /data-state="laugh"/);
  assert.ok(renderRobot('nope').includes(OUTFITS[0].src));
});
