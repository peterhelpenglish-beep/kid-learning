import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderRobot } from '../src/robot.js';

const ARMORS = ['training', 'gold', 'night', 'space', 'knight', 'badge'];

test('each explorer outfit renders the supplied Dino character with a stable outfit id', () => {
  ARMORS.forEach((armor) => {
    const markup = renderRobot(armor);
    assert.ok(markup.startsWith('<div class="dino-avatar"'));
    assert.ok(markup.includes(`data-armor="${armor}"`));
    assert.ok(markup.includes('data-state="idle"'));
    assert.ok(markup.includes('<img class="dino-outfit"'));
  });
});

test('unknown outfit falls back to training', () => {
  const markup = renderRobot('nope');
  assert.ok(markup.includes('data-armor="training"'));
  assert.ok(!markup.includes('nope'));
});

test('character is original and contains no copyrighted character references', () => {
  ARMORS.forEach((armor) => {
    assert.ok(!/spider|\bweb\b|marvel/i.test(renderRobot(armor)));
  });
});

test('robot shows the sprite state for a game event and idles for unknown ones', () => {
  assert.ok(renderRobot('training', 'correct').includes('data-state="laugh"'));
  assert.ok(renderRobot('training', 'unknown').includes('data-state="idle"'));
});

test('outfits remain visually addressable as distinct data attributes', () => {
  const set = new Set(ARMORS.map((a) => renderRobot(a)));
  assert.equal(set.size, ARMORS.length);
});
