const KEY = 'xk.state';

const fresh = () => ({
  stars: 0,
  xp: 0,
  sessions: 0,
  lastSessionDate: null,
  streak: 0,
  difficulty: { count: 1, feed: 1 },
});

export function loadState(storage) {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return fresh();
    const parsed = JSON.parse(raw);
    return { ...fresh(), ...parsed, difficulty: { ...fresh().difficulty, ...(parsed.difficulty || {}) } };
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
