const THRESHOLDS = [0, 30, 90, 180, 300, 450];
const ARMORS = ['training', 'gold', 'night', 'space', 'knight', 'badge'];

export function levelForXp(xp) {
  let level = 1;
  THRESHOLDS.forEach((t, i) => {
    if (xp >= t) level = i + 1;
  });
  return level;
}

export function armorForLevel(level) {
  const n = typeof level === 'number' && Number.isFinite(level) ? Math.floor(level) : 1;
  return ARMORS[Math.min(Math.max(n, 1), ARMORS.length) - 1];
}

export function xpToNext(xp) {
  const level = levelForXp(xp);
  if (level >= THRESHOLDS.length) return { need: xp, have: xp };
  const base = THRESHOLDS[level - 1];
  return { need: THRESHOLDS[level] - base, have: xp - base };
}
