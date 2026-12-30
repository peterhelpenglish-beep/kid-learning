import { isMuted, say, getAudioContext } from '../speech.js';

export const ROUNDS = 6;
export const TAP_LOCK_MS = 300;

const WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen',
  'nineteen', 'twenty',
];

export function numberWord(n) {
  return WORDS[n] || String(n);
}

export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

export function createTapLock(ms = TAP_LOCK_MS) {
  let until = 0;
  return () => {
    const now = Date.now();
    if (now < until) return false;
    until = now + ms;
    return true;
  };
}

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function createStarBar(total) {
  const bar = el('div', 'star-bar');
  bar.setAttribute('aria-hidden', 'true');
  const pips = [];
  for (let i = 0; i < total; i += 1) {
    const pip = el('span', 'star-pip', '\u2605');
    pips.push(pip);
    bar.append(pip);
  }
  return {
    bar,
    fill(count) {
      pips.forEach((pip, i) => pip.classList.toggle('on', i < count));
    },
  };
}

// Soft two-note chime, about 0.6 s long and quiet.
export function chime() {
  if (isMuted()) return;
  try {
    const audioCtx = getAudioContext();
    if (!audioCtx) return;
    const t0 = audioCtx.currentTime;
    [523.25, 783.99].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const start = t0 + i * 0.16;
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.06, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  } catch {
    return;
  }
}

// Tracks one game's timers and speech so nothing fires after it ends or is stopped.
export function createLifecycle(speak = say) {
  let finished = false;
  const timers = new Set();
  return {
    get finished() { return finished; },
    later(fn, ms) {
      const id = setTimeout(() => {
        timers.delete(id);
        if (!finished) fn();
      }, ms);
      timers.add(id);
      return id;
    },
    say(text) {
      if (!finished) speak(text);
    },
    stop() {
      finished = true;
      timers.forEach((id) => clearTimeout(id));
      timers.clear();
    },
  };
}

export function showStarBurst(parent) {
  const star = el('div', 'star-burst', '\u2605');
  parent.append(star);
  setTimeout(() => star.remove(), 1100);
}
