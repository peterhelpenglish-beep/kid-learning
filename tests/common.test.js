import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closingDelay } from '../src/games/common.js';

test('closingDelay never goes under 1200ms and grows 60ms a character plus 400ms', () => {
  assert.equal(closingDelay(''), 1200);
  assert.equal(closingDelay('Same!'), 1200);
  assert.equal(closingDelay('x'.repeat(20)), 1600);
  assert.equal(closingDelay('The train counts one, two, three, four, five, six'), 60 * 49 + 400);
  assert.ok(closingDelay('a longer closing sentence about numbers') > closingDelay('short one'));
});
