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
    };
  } catch {
    return fresh();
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
