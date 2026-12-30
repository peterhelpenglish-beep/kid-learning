import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelForXp, armorForLevel, xpToNext } from '../src/levels.js';

test('thresholds map to levels 1 to 6', () => {
  const xs = [0, 30, 90, 180, 300, 450];
  xs.forEach((x, i) => assert.equal(levelForXp(x), i + 1));
  assert.equal(levelForXp(29), 1);
  assert.equal(levelForXp(9999), 6);
});

test('armor names', () => {
  assert.equal(armorForLevel(1), 'training');
  assert.equal(armorForLevel(6), 'badge');
});

test('xpToNext at max level', () => {
  const r = xpToNext(500);
  assert.equal(r.need, r.have);
});
