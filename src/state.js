const KEY = 'xk.state';
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const fresh = () => ({
  stars: 0,
  xp: 0,
  sessions: 0,
  lastSessionDate: null,
  streak: 0,
  difficulty: { count: 1, feed: 1 },
  countPlays: 0,
  todayProgress: null,
  placement: null,
});

function num(value, fallback, min = 0, max = Infinity) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function progress(value) {
  if (!value || typeof value !== 'object') return null;
  const done = num(value.done, null, 0, 3);
  if (!ISO_DATE.test(value.date) || done === null) return null;
  return { date: value.date, done: Math.floor(done) };
}

function placement(value) {
  if (!value || typeof value !== 'object' || value.done !== true) return null;
  if (value.mode !== 'child' && value.mode !== 'parent') return null;
  if (typeof value.date !== 'string' || !ISO_DATE.test(value.date)) return null;
  return { done: true, mode: value.mode, date: value.date };
}

export function isoDateLocal(now) {
  const pad = (v) => String(v).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function loadState(storage) {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return fresh();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fresh();
    const base = fresh();
    const diff = parsed.difficulty && typeof parsed.difficulty === 'object' ? parsed.difficulty : {};
    return {
      stars: num(parsed.stars, base.stars),
      xp: num(parsed.xp, base.xp),
      sessions: num(parsed.sessions, base.sessions),
      lastSessionDate: ISO_DATE.test(parsed.lastSessionDate) ? parsed.lastSessionDate : null,
      streak: num(parsed.streak, base.streak),
      difficulty: {
        count: num(diff.count, base.difficulty.count, 1, 10),
        feed: num(diff.feed, base.difficulty.feed, 1, 10),
      },
      countPlays: Math.floor(num(parsed.countPlays, base.countPlays)),
      todayProgress: progress(parsed.todayProgress),
      placement: placement(parsed.placement),
    };
  } catch {
    return fresh();
  }
}

// True for a state saved before placement existed (no placement key at all), not for a parent redo (key is null).
export function hasPlacementKey(storage) {
  try {
    const parsed = JSON.parse(storage.getItem(KEY));
    return Boolean(parsed) && typeof parsed === 'object' && 'placement' in parsed;
  } catch {
    return false;
  }
}

export function saveState(storage, state) {
  try {
    storage.setItem(KEY, JSON.stringify(state));
  } catch {
    // storage full or blocked: play continues without saving
  }
}

export function addStars(state, n) {
  return { ...state, stars: Math.max(0, state.stars + n) };
}

function dayBefore(iso) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function completeSession(state, isoDate) {
  const consecutive = state.lastSessionDate === dayBefore(isoDate);
  return {
    ...state,
    sessions: state.sessions + 1,
    xp: state.xp + 10,
    lastSessionDate: isoDate,
    streak: consecutive ? state.streak + 1 : 1,
  };
}
