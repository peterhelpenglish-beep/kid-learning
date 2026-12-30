import { test } from 'node:test';
import assert from 'node:assert/strict';
import { worldForSessions } from '../src/session.js';
import { worldIndexForSessions } from '../src/main.js';

test('the world map advances by participation, not accuracy', () => {
  assert.equal(worldForSessions(0), 'Leafy Valley');
  assert.equal(worldForSessions(14), 'Leafy Valley');
  assert.equal(worldForSessions(15), 'Pebble River');
  assert.equal(worldForSessions(30), 'Fossil Garden');
  assert.equal(worldForSessions(45), 'Rainbow Sky Island');
  assert.equal(worldForSessions(500), 'Rainbow Sky Island');
});

test('invalid and negative session counts safely begin at Leafy Valley', () => {
  assert.equal(worldForSessions(-3), 'Leafy Valley');
  assert.equal(worldForSessions('nope'), 'Leafy Valley');
});

test('the home map uses the same four-stage participation thresholds', () => {
  assert.equal(worldIndexForSessions(0), 0);
  assert.equal(worldIndexForSessions(14), 0);
  assert.equal(worldIndexForSessions(15), 1);
  assert.equal(worldIndexForSessions(30), 2);
  assert.equal(worldIndexForSessions(45), 3);
  assert.equal(worldIndexForSessions('not-a-number'), 0);
});
