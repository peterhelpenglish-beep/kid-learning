const QUEUE_KEY = 'xk.queue';
const BATCH = 50;
const inFlight = new WeakSet();

function newId() {
  try {
    const c = globalThis.crypto;
    if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  } catch {
    // fall through to the manual id
  }
  const rand = () => Math.random().toString(36).slice(2, 10);
  return `${Date.now().toString(36)}-${rand()}${rand()}`;
}

function readQueue(storage) {
  try {
    const parsed = JSON.parse(storage.getItem(QUEUE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQueue(storage, queue) {
  try {
    storage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // storage full or blocked: the event is dropped, play continues
  }
}

export function enqueue(storage, event) {
  const queue = readQueue(storage);
  queue.push({ id: newId(), ...event });
  writeQueue(storage, queue);
}

async function sendBatch(fetchFn, url, batch) {
  const res = await fetchFn(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(batch),
  });
  if (!res || !res.ok || typeof res.json !== 'function') return false;
  const reply = await res.json();
  return Boolean(reply) && reply.ok === true;
}

export async function flush(storage, fetchFn, url) {
  const total = readQueue(storage).length;
  if (!url || total === 0 || inFlight.has(storage)) {
    return { sent: 0, left: total };
  }
  inFlight.add(storage);
  let sent = 0;
  try {
    // The queue is append-only, so the events being sent are always its first entries.
    while (sent < total) {
      const queue = readQueue(storage);
      const batch = queue.slice(0, Math.min(BATCH, total - sent));
      if (batch.length === 0) break;
      if (!(await sendBatch(fetchFn, url, batch))) break;
      writeQueue(storage, readQueue(storage).slice(batch.length));
      sent += batch.length;
    }
  } catch {
    // offline or unreadable reply: keep the rest for the next flush
  } finally {
    inFlight.delete(storage);
  }
  return { sent, left: readQueue(storage).length };
}
