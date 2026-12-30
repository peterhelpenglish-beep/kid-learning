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

const ev = (n) => ({ type: 'activity_done', at: `2026-12-30T10:00:0${n}Z`, data: { n } });
const queued = (s) => JSON.parse(s.getItem(QUEUE_KEY) || '[]');
const okFetch = (calls) => async (url, init) => {
  calls.push({ url, init });
  return { ok: true, status: 200 };
};

test('enqueue persists events in order', () => {
  const s = fakeStorage();
  enqueue(s, ev(1));
  enqueue(s, ev(2));
  assert.deepEqual(queued(s), [ev(1), ev(2)]);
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
  assert.deepEqual(JSON.parse(calls[0].init.body), [ev(1), ev(2)]);
  assert.deepEqual(queued(s), []);
});

test('flush with a rejected fetch keeps all events and does not throw', async () => {
  const s = fakeStorage();
  enqueue(s, ev(1));
  enqueue(s, ev(2));
  const res = await flush(s, async () => { throw new Error('offline'); }, 'https://example.test/exec');
  assert.deepEqual(res, { sent: 0, left: 2 });
  assert.deepEqual(queued(s), [ev(1), ev(2)]);
});

test('flush with a non-OK response keeps events', async () => {
  const s = fakeStorage();
  enqueue(s, ev(1));
  const res = await flush(s, async () => ({ ok: false, status: 500 }), 'https://example.test/exec');
  assert.deepEqual(res, { sent: 0, left: 1 });
  assert.deepEqual(queued(s), [ev(1)]);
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
  assert.deepEqual(queued(s), [ev(1)]);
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
  assert.deepEqual(queued(s), [ev(1)]);
});

test('events enqueued during an in-flight flush are not lost', async () => {
  const s = fakeStorage();
  enqueue(s, ev(1));
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const pending = flush(s, async () => { await gate; return { ok: true, status: 200 }; }, 'https://example.test/exec');
  enqueue(s, ev(2));
  release();
  const res = await pending;
  assert.deepEqual(res, { sent: 1, left: 1 });
  assert.deepEqual(queued(s), [ev(2)]);
});

test('a second flush while one is in flight does not send duplicates', async () => {
  const s = fakeStorage();
  enqueue(s, ev(1));
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  let calls = 0;
  const slow = async () => { calls += 1; await gate; return { ok: true, status: 200 }; };
  const first = flush(s, slow, 'https://example.test/exec');
  const second = await flush(s, slow, 'https://example.test/exec');
  assert.equal(second.sent, 0);
  release();
  await first;
  assert.equal(calls, 1);
  assert.deepEqual(queued(s), []);
});
