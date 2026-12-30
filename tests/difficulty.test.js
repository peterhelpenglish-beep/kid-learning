import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTracker } from '../src/difficulty.js';

test('3 correct raises level', () => {
  const t = createTracker(2, 1, 10);
  t.record(true); t.record(true); t.record(true);
  assert.equal(t.level(), 3);
});

test('2 wrong lowers level', () => {
  const t = createTracker(2, 1, 10);
  t.record(false); t.record(false);
  assert.equal(t.level(), 1);
});

test('bounds hold', () => {
  const lo = createTracker(1, 1, 10);
  lo.record(false); lo.record(false);
  assert.equal(lo.level(), 1);
  const hi = createTracker(10, 1, 10);
  hi.record(true); hi.record(true); hi.record(true);
  assert.equal(hi.level(), 10);
});

test('a wrong answer resets the correct streak', () => {
  const t = createTracker(2, 1, 10);
  t.record(true); t.record(true); t.record(false); t.record(true);
  assert.equal(t.level(), 2);
});
