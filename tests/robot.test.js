import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderRobot } from '../src/robot.js';

const ARMORS = ['training', 'gold', 'night', 'space', 'knight', 'badge'];

test('each explorer outfit renders a friendly dinosaur svg', () => {
  ARMORS.forEach((armor) => {
    const svg = renderRobot(armor);
    assert.ok(svg.startsWith('<svg'));
    assert.ok(svg.includes(`data-armor="${armor}"`));
    assert.ok(svg.includes('friendly explorer'));
    assert.ok(svg.includes('#7BBC84'));
  });
});

test('unknown outfit falls back to training', () => {
  const svg = renderRobot('nope');
  assert.ok(svg.includes('data-armor="training"'));
  assert.ok(!svg.includes('nope'));
});

test('character is original and contains no copyrighted character references', () => {
  ARMORS.forEach((armor) => {
    assert.ok(!/spider|web|marvel/i.test(renderRobot(armor)));
  });
});

test('outfits are visually distinct', () => {
  const set = new Set(ARMORS.map((a) => renderRobot(a)));
  assert.equal(set.size, ARMORS.length);
});
