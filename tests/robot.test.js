import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderRobot } from '../src/robot.js';

const ARMORS = ['training', 'gold', 'night', 'space', 'knight', 'badge'];

test('each armor renders an svg with its marker and gold fill', () => {
  ARMORS.forEach((armor) => {
    const svg = renderRobot(armor);
    assert.ok(svg.startsWith('<svg'));
    assert.ok(svg.includes(`data-armor="${armor}"`));
    assert.ok(svg.includes('#D4A017'));
  });
});

test('unknown armor falls back to training', () => {
  const svg = renderRobot('nope');
  assert.ok(svg.includes('data-armor="training"'));
  assert.ok(!svg.includes('nope'));
});

test('no spider or web imagery', () => {
  ARMORS.forEach((armor) => {
    assert.ok(!/spider|web/i.test(renderRobot(armor)));
  });
});

test('armors are visually distinct', () => {
  const set = new Set(ARMORS.map((a) => renderRobot(a)));
  assert.equal(set.size, ARMORS.length);
});
