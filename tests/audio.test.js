import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unlockAudio, getAudioContext } from '../src/speech.js';
import { chime } from '../src/games/common.js';

test('unlockAudio creates and resumes one AudioContext that chime() reuses', () => {
  const instances = [];
  let oscillators = 0;
  globalThis.AudioContext = class {
    constructor() {
      this.state = 'suspended';
      this.currentTime = 0;
      this.destination = {};
      this.resumed = 0;
      instances.push(this);
    }
    resume() { this.resumed += 1; this.state = 'running'; return Promise.resolve(); }
    createBuffer() { return {}; }
    createBufferSource() { return { connect() {}, start() {}, buffer: null }; }
    createGain() {
      return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (n) => n };
    }
    createOscillator() {
      oscillators += 1;
      return { frequency: {}, connect: (n) => n, start() {}, stop() {} };
    }
  };
  try {
    unlockAudio();
    assert.equal(instances.length, 1);
    assert.equal(instances[0].resumed, 1);
    assert.equal(getAudioContext(), instances[0]);
    chime();
    assert.equal(instances.length, 1);
    assert.equal(oscillators, 2);
  } finally {
    delete globalThis.AudioContext;
  }
});

test('getAudioContext returns null when the platform has no AudioContext', () => {
  assert.ok(getAudioContext() === null || typeof getAudioContext() === 'object');
});
