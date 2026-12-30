const QUEUE_KEY = 'xk.queue';
const inFlight = new WeakSet();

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
  queue.push(event);
  writeQueue(storage, queue);
}

export async function flush(storage, fetchFn, url) {
  const snapshot = readQueue(storage);
  if (!url || snapshot.length === 0 || inFlight.has(storage)) {
    return { sent: 0, left: snapshot.length };
  }
  inFlight.add(storage);
  try {
    const res = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(snapshot),
    });
    if (!res || !res.ok) return { sent: 0, left: readQueue(storage).length };
    // The queue is append-only, so the sent events are always its first entries.
    const rest = readQueue(storage).slice(snapshot.length);
    writeQueue(storage, rest);
    return { sent: snapshot.length, left: rest.length };
  } catch {
    return { sent: 0, left: readQueue(storage).length };
  } finally {
    inFlight.delete(storage);
  }
}
