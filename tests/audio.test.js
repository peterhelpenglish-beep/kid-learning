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

// One fake Audio class for the whole file: speech.js caches its template element per sound.
const behaviour = { ogg: '', play: 'resolve', plays: 0, errors: [] };
class FakeAudio {
  constructor(src) { this.src = src; this.listeners = {}; }
  canPlayType(type) { return type.startsWith('audio/ogg') ? behaviour.ogg : 'maybe'; }
  cloneNode() { const c = new FakeAudio(this.src); behaviour.errors.push(c); return c; }
  addEventListener(type, fn) { this.listeners[type] = fn; }
  play() {
    behaviour.plays += 1;
    return behaviour.play === 'reject' ? Promise.reject(new Error('blocked')) : Promise.resolve();
  }
}

function withFakes(config, fn) {
  let oscillators = 0;
  // The AudioContext is a module singleton created by the first test, so instrument that one.
  const ctx = getAudioContext();
  ctx.createGain = () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect: (n) => n });
  ctx.createOscillator = () => { oscillators += 1; return { frequency: {}, connect: (n) => n, start() {}, stop() {} }; };
  globalThis.Audio = FakeAudio;
  Object.assign(behaviour, { ogg: '', play: 'resolve', plays: 0, errors: [] }, config);
  return Promise.resolve(fn(() => oscillators)).finally(() => { delete globalThis.Audio; });
}
const settle = () => new Promise((r) => { setImmediate(r); });

test('chime plays the recorded jingle when the browser can play OGG', () => withFakes({ ogg: 'probably' }, async (osc) => {
  chime();
  await settle();
  assert.equal(behaviour.plays, 1);
  assert.equal(osc(), 0);
}));

test('chime falls back to the synthesized notes when OGG is not supported', () => withFakes({ ogg: '' }, async (osc) => {
  chime();
  await settle();
  assert.equal(behaviour.plays, 0);
  assert.equal(osc(), 2);
}));

test('chime falls back when play() is rejected', () => withFakes({ ogg: 'probably', play: 'reject' }, async (osc) => {
  chime();
  await settle();
  assert.equal(osc(), 2);
}));

test('chime falls back once when the element reports an error', () => withFakes({ ogg: 'probably' }, async (osc) => {
  chime();
  behaviour.errors[0].listeners.error();
  behaviour.errors[0].listeners.error();
  await settle();
  assert.equal(osc(), 2);
}));
