import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderRobot } from '../src/robot.js';

const ARMORS = ['training', 'gold', 'night', 'space', 'knight', 'badge'];

test('each explorer outfit renders the supplied Dino character with a stable outfit id', () => {
  ARMORS.forEach((armor) => {
    const markup = renderRobot(armor);
    assert.ok(markup.startsWith('<div class="dino-avatar"'));
    assert.ok(markup.includes(`data-armor="${armor}"`));
    assert.ok(markup.includes('friendly explorer'));
    assert.ok(markup.includes('data-pose="idle"'));
  });
});

test('unknown outfit falls back to training', () => {
  const markup = renderRobot('nope');
  assert.ok(markup.includes('data-armor="training"'));
  assert.ok(!markup.includes('nope'));
});

test('character is original and contains no copyrighted character references', () => {
  ARMORS.forEach((armor) => {
    assert.ok(!/spider|web|marvel/i.test(renderRobot(armor)));
  });
});

test('character supports the four animation states used by the game UI', () => {
  ['idle', 'walk', 'jump', 'roar'].forEach((pose) => {
    assert.ok(renderRobot('training', pose).includes(`data-pose="${pose}"`));
  });
  assert.ok(renderRobot('training', 'unknown').includes('data-pose="idle"'));
});

test('outfits remain visually addressable as distinct data attributes', () => {
  const set = new Set(ARMORS.map((a) => renderRobot(a)));
  assert.equal(set.size, ARMORS.length);
});
