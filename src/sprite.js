// Mirrors assets/character/sprite-manifest.json (tests keep them equal).
export const ATLAS = {
  file: 'dino-atlas.webp',
  frameSize: 160,
  columns: 4,
  rows: 2,
  frames: ['idle', 'walk-1', 'walk-2', 'laugh', 'wave', 'think', 'point', 'celebrate'],
};

const STATE_FOR_EVENT = {
  start: 'wave',
  waiting: 'idle',
  question: 'point',
  puzzle: 'think',
  correct: 'laugh',
  levelup: 'celebrate',
  done: 'celebrate',
  travel: 'walk',
};
const STATES = ['idle', 'walk', 'laugh', 'wave', 'think', 'point', 'celebrate'];

export function spriteState(eventOrState) {
  const state = STATE_FOR_EVENT[eventOrState] || eventOrState;
  return STATES.includes(state) ? state : 'idle';
}

// Percentages for background-position when the atlas is scaled to columns x rows frames.
export function frameOffset(frame) {
  const index = Math.max(0, ATLAS.frames.indexOf(frame));
  return {
    x: ((index % ATLAS.columns) / (ATLAS.columns - 1)) * 100,
    y: (Math.floor(index / ATLAS.columns) / (ATLAS.rows - 1)) * 100,
  };
}

export function renderSprite(eventOrState) {
  const state = spriteState(eventOrState);
  const { x, y } = frameOffset(state === 'walk' ? 'walk-1' : state);
  return `<div class="dino-sprite" data-state="${state}" style="background-position:${x.toFixed(3)}% ${y}%" aria-hidden="true"></div>`;
}
