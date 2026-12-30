import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

let spoken;
let players;
let playResult;
let launch = 0;
const flush = () => new Promise((r) => { setImmediate(r); });
// A query string gives each test a fresh module, i.e. a fresh app launch.
const speech = () => { launch += 1; return import(`../src/speech.js?launch=${launch}`); };

beforeEach(() => {
  spoken = [];
  players = [];
  playResult = () => Promise.resolve();
  globalThis.speechSynthesis = { cancel() {}, speak: (u) => spoken.push(u.text), getVoices: () => [] };
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  globalThis.Audio = class {
    constructor(src) { this.src = src; this.on = {}; this.plays = 0; this.paused = false; players.push(this); }
    addEventListener(type, fn) { this.on[type] = fn; }
    play() { this.plays += 1; return playResult(); }
    pause() { this.paused = true; }
  };
});
afterEach(() => {
  delete globalThis.speechSynthesis;
  delete globalThis.SpeechSynthesisUtterance;
  delete globalThis.Audio;
});

test('nothing plays before the gesture; the greeting then plays once per launch', async () => {
  const s = await speech();
  assert.equal(players.length, 0);
  s.playGreeting();
  s.playGreeting();
  assert.equal(players.length, 1);
  assert.equal(players[0].plays, 1);
  assert.equal(players[0].src, 'assets/voice/dino-greeting-cassidy.mp3');
});

test('the first prompt waits for the greeting to end', async () => {
  const s = await speech();
  s.playGreeting();
  s.say('Pop three');
  assert.deepEqual(spoken, []);
  players[0].on.ended();
  assert.deepEqual(spoken, ['Pop three']);
});

test('a second line means the child is playing, so it cuts the greeting', async () => {
  const s = await speech();
  s.playGreeting();
  s.say('Pop three');
  s.say('one');
  assert.equal(players[0].paused, true);
  assert.deepEqual(spoken, ['one']);
  players[0].on.ended();
  assert.deepEqual(spoken, ['one']);
});

test('stopping the session stops the greeting and drops its queued prompt', async () => {
  const s = await speech();
  s.playGreeting();
  s.say('Pop three');
  s.cancelSpeech();
  assert.equal(players[0].paused, true);
  players[0].on.ended();
  assert.deepEqual(spoken, []);
});

test('a missing file falls back to the device voice', async () => {
  const s = await speech();
  s.playGreeting();
  s.say('Pop three');
  players[0].on.error();
  assert.deepEqual(spoken, ['Pop three']);
});

test('a rejected or throwing play() falls back to the device voice', async () => {
  playResult = () => Promise.reject(new Error('NotAllowedError'));
  let s = await speech();
  s.playGreeting();
  s.say('Pop three');
  await flush();
  assert.deepEqual(spoken, ['Pop three']);
  playResult = () => { throw new Error('unsupported'); };
  s = await speech();
  s.playGreeting();
  s.say('Pop four');
  assert.deepEqual(spoken, ['Pop three', 'Pop four']);
});

test('without an Audio constructor the device voice speaks at once', async () => {
  delete globalThis.Audio;
  const s = await speech();
  s.playGreeting();
  s.say('Pop three');
  assert.deepEqual(spoken, ['Pop three']);
});

test('muted or voice off never starts the greeting, and muting stops a running one', async () => {
  const s = await speech();
  s.setMuted(true);
  s.playGreeting();
  s.setMuted(false);
  s.setAudioSettings({ voice: false });
  s.playGreeting();
  assert.equal(players.length, 0);
  s.setAudioSettings({ voice: true });
  s.playGreeting();
  assert.equal(players.length, 1);
  s.setMuted(true);
  assert.equal(players[0].paused, true);
});
