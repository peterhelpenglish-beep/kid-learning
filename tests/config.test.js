import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getSheetUrl, isValidSheetUrl, saveSheetUrl, readSheetFromHash } from '../src/config.js';
import { getStorage, consumeSheetHash, requestPersistence } from '../src/main.js';

const GOOD = 'https://script.google.com/macros/s/AKfycbxyz/exec';
const fake = (init) => {
  const m = new Map(init ? Object.entries(init) : []);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
};

test('isValidSheetUrl accepts only https Apps Script URLs', () => {
  assert.equal(isValidSheetUrl(GOOD), true);
  const bad = [
    '', null, undefined, 42, 'http://script.google.com/macros/s/x/exec',
    'https://example.com/macros/s/x/exec', 'https://script.google.com.evil.com/x',
    'https://script.google.com@evil.com/x', 'https://evil.com/https://script.google.com/',
    'javascript:alert(1)', 'https://script.google.com/', ' https://script.google.com/macros/s/x/exec',
  ];
  bad.forEach((u) => assert.equal(isValidSheetUrl(u), false, String(u)));
});

test('getSheetUrl reads the stored URL and ignores missing or invalid values', () => {
  assert.equal(getSheetUrl(fake()), '');
  assert.equal(getSheetUrl(fake({ 'xk.sheetUrl': GOOD })), GOOD);
  assert.equal(getSheetUrl(fake({ 'xk.sheetUrl': 'https://evil.com/x' })), '');
  assert.equal(getSheetUrl({ getItem() { throw new Error('x'); } }), '');
  assert.equal(getSheetUrl(null), '');
});

test('saveSheetUrl stores only valid URLs', () => {
  const s = fake();
  assert.equal(saveSheetUrl(s, 'https://evil.com/x'), false);
  assert.equal(getSheetUrl(s), '');
  assert.equal(saveSheetUrl(s, GOOD), true);
  assert.equal(getSheetUrl(s), GOOD);
});

test('readSheetFromHash decodes a valid #sheet= value and rejects others', () => {
  assert.equal(readSheetFromHash('#sheet=' + encodeURIComponent(GOOD)), GOOD);
  assert.equal(readSheetFromHash('#sheet=' + encodeURIComponent('https://evil.com/x')), null);
  assert.equal(readSheetFromHash('#other=1'), null);
  assert.equal(readSheetFromHash(''), null);
});

test('consumeSheetHash stores a valid URL and clears the hash', () => {
  const s = fake();
  const calls = [];
  const win = {
    location: { hash: '#sheet=' + encodeURIComponent(GOOD), pathname: '/kid-learning/', search: '' },
    history: { replaceState: (...a) => calls.push(a) },
  };
  consumeSheetHash(s, win);
  assert.equal(getSheetUrl(s), GOOD);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][2], '/kid-learning/');
});

test('consumeSheetHash clears an invalid hash without storing it', () => {
  const s = fake();
  const calls = [];
  const win = {
    location: { hash: '#sheet=' + encodeURIComponent('https://evil.com/x'), pathname: '/', search: '' },
    history: { replaceState: (...a) => calls.push(a) },
  };
  consumeSheetHash(s, win);
  assert.equal(getSheetUrl(s), '');
  assert.equal(calls.length, 1);
});

test('getStorage falls back to memory when writing throws', () => {
  const win = {
    localStorage: {
      getItem: () => null,
      setItem() { throw new Error('QuotaExceeded'); },
      removeItem() {},
    },
  };
  const s = getStorage(win);
  s.setItem('a', '1');
  assert.equal(s.getItem('a'), '1');
  s.removeItem('a');
  assert.equal(s.getItem('a'), null);
});

test('getStorage falls back when localStorage access throws and keeps real storage otherwise', () => {
  const blocked = { get localStorage() { throw new Error('blocked'); } };
  const s = getStorage(blocked);
  s.setItem('k', 'v');
  assert.equal(s.getItem('k'), 'v');

  const data = new Map();
  const real = {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  };
  assert.equal(getStorage({ localStorage: real }), real);
});

test('requestPersistence calls storage.persist once and swallows every failure', async () => {
  let calls = 0;
  requestPersistence({ storage: { persist: async () => { calls += 1; return true; } } });
  assert.equal(calls, 1);
  requestPersistence({ storage: { persist: () => Promise.reject(new Error('no')) } });
  requestPersistence({ storage: { persist: () => { throw new Error('sync'); } } });
  requestPersistence({ storage: {} });
  requestPersistence({});
  requestPersistence(undefined);
  await new Promise((r) => setTimeout(r, 5));
});
