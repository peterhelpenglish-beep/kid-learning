import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enqueue, flush } from '../src/sync.js';

const QUEUE_KEY = 'xk.queue';

function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
  };
}

const ev = (n) => ({ type: 'activity_done', at: `2026-12-30T10:00:0${n % 10}Z`, data: { n } });
const queued = (s) => JSON.parse(s.getItem(QUEUE_KEY) || '[]');
const reply = (json = { ok: true }) => ({ ok: true, status: 200, json: async () => json });
const okFetch = (calls) => async (url, init) => {
  calls.push({ url, init });
  return reply();
};
const noId = (list) => list.map(({ id, ...rest }) => rest);

test('enqueue persists events in order', () => {
  const s = fakeStorage();
  enqueue(s, ev(1));
  enqueue(s, ev(2));
  assert.deepEqual(noId(queued(s)), [ev(1), ev(2)]);
});

test('every enqueued event gets a unique string id and an existing id is kept', () => {
  const s = fakeStorage();
  for (let i = 0; i < 100; i += 1) enqueue(s, ev(i));
  enqueue(s, { ...ev(1), id: 'keep-me-please' });
  const ids = queued(s).map((e) => e.id);
  assert.ok(ids.every((id) => typeof id === 'string' && id.length >= 8));
  assert.equal(new Set(ids).size, 101);
  assert.equal(ids[100], 'keep-me-please');
});

test('ids still work without crypto.randomUUID', () => {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
  try {
    const s = fakeStorage();
    enqueue(s, ev(1));
    enqueue(s, ev(2));
    const [a, b] = queued(s);
    assert.ok(typeof a.id === 'string' && a.id.length >= 8);
    assert.notEqual(a.id, b.id);
  } finally {
    if (desc) Object.defineProperty(globalThis, 'crypto', desc);
    else delete globalThis.crypto;
  }
});

test('flush success posts one text/plain JSON array and empties the queue', async () => {
  const s = fakeStorage();
  enqueue(s, ev(1));
  enqueue(s, ev(2));
  const calls = [];
  const res = await flush(s, okFetch(calls), 'https://example.test/exec');
  assert.deepEqual(res, { sent: 2, left: 0 });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://example.test/exec');
  assert.equal(calls[0].init.method, 'POST');
  assert.match(calls[0].init.headers['Content-Type'], /^text\/plain/);
  assert.deepEqual(noId(JSON.parse(calls[0].init.body)), [ev(1), ev(2)]);
  assert.deepEqual(queued(s), []);
});

test('flush with a rejected fetch keeps all events and does not throw', async () => {
  const s = fakeStorage();
  enqueue(s, ev(1));
  enqueue(s, ev(2));
  const res = await flush(s, async () => { throw new Error('offline'); }, 'https://example.test/exec');
  assert.deepEqual(res, { sent: 0, left: 2 });
  assert.deepEqual(noId(queued(s)), [ev(1), ev(2)]);
});

test('flush with a non-OK response keeps events', async () => {
  const s = fakeStorage();
  enqueue(s, ev(1));
  const res = await flush(s, async () => ({ ok: false, status: 500 }), 'https://example.test/exec');
  assert.deepEqual(res, { sent: 0, left: 1 });
  assert.deepEqual(noId(queued(s)), [ev(1)]);
});

test('an HTTP 200 whose body is not ok:true keeps events', async () => {
  const s = fakeStorage();
  enqueue(s, ev(1));
  const url = 'https://example.test/exec';
  assert.deepEqual(await flush(s, async () => reply({ ok: false, error: 'bad' }), url), { sent: 0, left: 1 });
  assert.deepEqual(await flush(s, async () => reply({}), url), { sent: 0, left: 1 });
  assert.deepEqual(await flush(s, async () => reply('ok'), url), { sent: 0, left: 1 });
  assert.deepEqual(await flush(s, async () => ({ ok: true, json: async () => { throw new Error('html'); } }), url), { sent: 0, left: 1 });
  assert.deepEqual(await flush(s, async () => ({ ok: true }), url), { sent: 0, left: 1 });
  assert.equal(queued(s).length, 1);
});

test('flush sends at most 50 events per request and empties a long queue', async () => {
  const s = fakeStorage();
  for (let i = 0; i < 120; i += 1) enqueue(s, ev(i));
  const calls = [];
  const res = await flush(s, okFetch(calls), 'https://example.test/exec');
  assert.deepEqual(calls.map((c) => JSON.parse(c.init.body).length), [50, 50, 20]);
  assert.deepEqual(res, { sent: 120, left: 0 });
  assert.deepEqual(queued(s), []);
  const ids = calls.flatMap((c) => JSON.parse(c.init.body).map((e) => e.id));
  assert.equal(new Set(ids).size, 120);
});

test('flush stops at the first failing slice and keeps the rest', async () => {
  const s = fakeStorage();
  for (let i = 0; i < 120; i += 1) enqueue(s, ev(i));
  let n = 0;
  const res = await flush(s, async () => { n += 1; return n === 1 ? reply() : reply({ ok: false }); }, 'https://example.test/exec');
  assert.equal(n, 2);
  assert.deepEqual(res, { sent: 50, left: 70 });
  assert.equal(queued(s).length, 70);
  assert.equal(queued(s)[0].data.n, 50);
});

test('flush with an empty queue makes no fetch call', async () => {
  const s = fakeStorage();
  const calls = [];
  const res = await flush(s, okFetch(calls), 'https://example.test/exec');
  assert.deepEqual(res, { sent: 0, left: 0 });
  assert.equal(calls.length, 0);
});

test('corrupt queue JSON does not throw and is treated as empty', async () => {
  const s = fakeStorage({ [QUEUE_KEY]: '{not json' });
  const calls = [];
  assert.deepEqual(await flush(s, okFetch(calls), 'https://example.test/exec'), { sent: 0, left: 0 });
  assert.equal(calls.length, 0);
  enqueue(s, ev(1));
  assert.deepEqual(noId(queued(s)), [ev(1)]);
});

test('non-array queue value is treated as empty', async () => {
  const s = fakeStorage({ [QUEUE_KEY]: '{"a":1}' });
  assert.deepEqual(await flush(s, okFetch([]), 'https://example.test/exec'), { sent: 0, left: 0 });
});

test('flush with an empty url does nothing and keeps events', async () => {
  const s = fakeStorage();
  enqueue(s, ev(1));
  const calls = [];
  const res = await flush(s, okFetch(calls), '');
  assert.deepEqual(res, { sent: 0, left: 1 });
  assert.equal(calls.length, 0);
  assert.deepEqual(noId(queued(s)), [ev(1)]);
});

test('events enqueued during an in-flight flush are not lost', async () => {
  const s = fakeStorage();
  enqueue(s, ev(1));
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const pending = flush(s, async () => { await gate; return reply(); }, 'https://example.test/exec');
  enqueue(s, ev(2));
  release();
  const res = await pending;
  assert.deepEqual(res, { sent: 1, left: 1 });
  assert.deepEqual(noId(queued(s)), [ev(2)]);
});

test('a second flush while one is in flight does not send duplicates', async () => {
  const s = fakeStorage();
  enqueue(s, ev(1));
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  let calls = 0;
  const slow = async () => { calls += 1; await gate; return reply(); };
  const first = flush(s, slow, 'https://example.test/exec');
  const second = await flush(s, slow, 'https://example.test/exec');
  assert.equal(second.sent, 0);
  release();
  await first;
  assert.equal(calls, 1);
  assert.deepEqual(queued(s), []);
});
