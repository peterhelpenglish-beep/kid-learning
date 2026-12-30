import { test } from 'node:test';
import assert from 'node:assert/strict';
import { worldForSessions } from '../src/session.js';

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
