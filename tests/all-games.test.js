import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, planSession } from '../src/session.js';
import { loadState, saveState } from '../src/state.js';
import { setUnlockAll } from '../src/config.js';
import { makePath } from '../src/games/trace-shapes.js';
import { glyphStrokes } from '../src/games/trace-glyphs.js';
import { installFakeDom, findAll, makeContainer } from './helpers/fake-dom.js';

const NOW = new Date(2026, 11, 30, 10, 0);
const DATE = '2026-12-30';
const PATTERNS = ['🍃🌼🍃🌼🍃🌼', '🔴🔵🔵🔴🔵🔵', '⭐⭐🌙⭐⭐🌙', '🍎🍌🍇🍎🍌🍇', '🦕🦖🦕🦖🦕🦖', '🐚🪨🌊🐚🪨🌊'].map((p) => [...p]);
const WORDS = { '🐱': 'CAT', '🐶': 'DOG', '☀️': 'SUN', '🎩': 'HAT', '🚌': 'BUS', '🖊️': 'PEN', '☕': 'CUP', '🐷': 'PIG', '🛏️': 'BED', '🗺️': 'MAP', '🦊': 'FOX', '🦇': 'BAT' };
const INITIAL = Object.fromEntries(Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ', (l, i) => [['🍎', '⚽', '🐱', '🐶', '🥚', '🐟', '🐐', '🎩', '🍦', '🧃', '🪁', '🦁', '🌙', '👃', '🐙', '🐷', '👸', '🌈', '☀️', '🌳', '☂️', '🚐', '💧', '📦', '🪀', '🦓'][i], l]));

let restore;
beforeEach(() => {
  setUnlockAll(false);
  restore = installFakeDom();
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
});
afterEach(() => {
  setUnlockAll(true);
  mock.timers.reset();
  restore();
});

const one = (root, cls) => findAll(root, cls)[0];
const tap = (node, type = 'click') => { node.fire(type); mock.timers.tick(400); };

// Joins the two stacks, or taps the blocks Dino eats, unless that was already done.
function wordInteract(c) {
  if (one(c, 'wp-token')) return;
  if (one(c, 'wp-join')) { tap(one(c, 'wp-join')); return; }
  const take = Number(/Tap (\d+)/.exec(one(c, 'cp-prompt').textContent)[1]);
  findAll(c, 'block').slice(0, take).forEach((b) => tap(b));
  mock.timers.tick(700);
}

// Plays one correct round of whichever game each solver is for.
const solve = {
  countpop: ['countpop', (c) => {
    if (!one(c, 'cp-tray')) {
      const seen = Number(one(c, 'block-stack').dataset.count);
      mock.timers.tick(1500);
      tap(findAll(c, 'cp-token').find((t) => Number(t.dataset.value) === seen));
      return;
    }
    while (one(c, 'cp-tray')) tap(one(c, 'cp-tray'));
  }],
  feedx: ['feedx', (c) => {
    const missing = /^(\d+) is (\d+) and/.exec(one(c, 'fx-prompt').textContent);
    const value = missing
      ? Number(missing[1]) - Number(missing[2])
      : findAll(c, 'block-stack').reduce((t, s) => t + Number(s.dataset.count), 0);
    if (one(c, 'fx-join')) tap(one(c, 'fx-join'));
    tap(findAll(c, 'fx-token').find((t) => Number(t.dataset.value) === value));
  }],
  memory: ['memory-game', (c) => {
    const cards = findAll(c, 'memory-card');
    cards.filter((a, i) => cards.findIndex((b) => b.dataset.pair === a.dataset.pair) === i)
      .forEach((a) => cards.filter((b) => b.dataset.pair === a.dataset.pair).forEach((b) => tap(b)));
  }],
  shapes: ['shape-game', (c) => {
    const target = /the (\w+)s!/.exec(one(c, 'cp-prompt').textContent)[1];
    findAll(c, 'shape-piece').filter((b) => b.attrs['aria-label'] === target).forEach((b) => tap(b));
  }],
  colours: ['colour-game', (c) => {
    const target = /the (\w+) things/.exec(one(c, 'cp-prompt').textContent)[1];
    findAll(c, 'colour-piece').filter((b) => b.attrs['aria-label'] === target).forEach((b) => tap(b));
  }],
  letters: ['letter-game', (c) => {
    const target = one(c, 'letter-big').textContent.toLowerCase();
    tap(findAll(c, 'letter-tile').find((b) => b.textContent.toLowerCase() === target));
  }],
  firstSounds: ['sound-game', (c) => {
    const target = INITIAL[one(c, 'sound-object').textContent];
    tap(findAll(c, 'letter-tile').find((b) => b.textContent === target));
  }],
  patterns: ['pattern-game', (c) => {
    const shown = findAll(c, 'pattern-token').map((t) => t.textContent).slice(0, -1);
    const next = PATTERNS.find((p) => shown.every((s, i) => s === p[i]))[shown.length];
    tap(findAll(c, 'pattern-choice').find((b) => b.textContent === next));
  }],
  wordBuilder: ['word-game', (c) => {
    [...WORDS[one(c, 'word-picture').textContent]].forEach((letter) => (
      tap(findAll(c, 'word-tile').find((b) => !b.disabled && b.textContent === letter))));
  }],
  traceShapes: ['trace-game', (c) => {
    const shape = /dotted (\w+)!/.exec(one(c, 'cp-prompt').textContent)[1];
    const canvas = one(c, 'trace-canvas');
    const at = ([x, y]) => ({ clientX: x, clientY: y });
    const path = makePath(shape, 36);
    canvas.fire('pointerdown', at(path[0]));
    path.forEach((p) => canvas.fire('pointermove', at(p)));
  }],
  traceGlyphs: ['glyph-game', (c) => {
    const char = /(\S)$/.exec(one(c, 'cp-prompt').textContent)[1];
    const canvas = one(c, 'trace-canvas');
    const at = ([x, y]) => ({ clientX: x, clientY: y });
    glyphStrokes(char).forEach((path) => {
      mock.timers.tick(400);
      canvas.fire('pointerdown', at(path[0]));
      path.forEach((p) => canvas.fire('pointermove', at(p)));
      canvas.fire('pointerup');
    });
  }],
  takeAway: ['take-away', (c) => {
    const take = Number(/Take away (\d+)/.exec(one(c, 'cp-prompt').textContent)[1]);
    findAll(c, 'block').slice(0, take).forEach((b) => tap(b));
  }],
  wordProblem: ['word-problem', (c) => {
    wordInteract(c);
    const answer = Number(findAll(c, 'block-stack')[0].dataset.count);
    tap(findAll(c, 'wp-token').find((t) => Number(t.dataset.value) === answer));
  }],
  moreLess: ['more-less', (c) => {
    const towers = findAll(c, 'mm-tower');
    const counts = towers.map((t) => Number(findAll(t, 'block-stack')[0].dataset.count));
    const more = /more/.test(one(c, 'cp-prompt').textContent);
    const pick = more ? Math.max(...counts) : Math.min(...counts);
    tap(towers[counts.indexOf(pick)]);
  }],
  numberTrain: ['number-train', (c) => {
    while (one(c, 'nt-active')) {
      const need = Number(one(c, 'nt-active').dataset.need);
      const have = findAll(one(c, 'nt-active'), 'block').length;
      for (let i = have; i < need; i += 1) tap(one(c, 'nt-tray'));
      for (let i = need; i < have; i += 1) tap(one(c, 'nt-remove'));
      tap(one(c, 'nt-done'));
    }
  }],
};

// One wrong tap, made before solving, for the games that report first-try rounds.
const stumble = {
  memory: (c) => {
    const cards = findAll(c, 'memory-card');
    tap(cards[0]);
    tap(cards.find((b) => b.dataset.pair !== cards[0].dataset.pair));
    mock.timers.tick(1000);
  },
  shapes: (c) => {
    const target = /the (\w+)s!/.exec(one(c, 'cp-prompt').textContent)[1];
    tap(findAll(c, 'shape-piece').find((b) => b.attrs['aria-label'] !== target));
  },
  colours: (c) => {
    const target = /the (\w+) things/.exec(one(c, 'cp-prompt').textContent)[1];
    tap(findAll(c, 'colour-piece').find((b) => b.attrs['aria-label'] !== target));
  },
  letters: (c) => {
    const target = one(c, 'letter-big').textContent.toLowerCase();
    tap(findAll(c, 'letter-tile').find((b) => b.textContent.toLowerCase() !== target));
  },
  firstSounds: (c) => {
    const target = INITIAL[one(c, 'sound-object').textContent];
    tap(findAll(c, 'letter-tile').find((b) => b.textContent !== target));
  },
  patterns: (c) => {
    const shown = findAll(c, 'pattern-token').map((t) => t.textContent).slice(0, -1);
    const next = PATTERNS.find((p) => shown.every((s, i) => s === p[i]))[shown.length];
    tap(findAll(c, 'pattern-choice').find((b) => b.textContent !== next));
  },
  wordBuilder: (c) => {
    const first = WORDS[one(c, 'word-picture').textContent][0];
    tap(findAll(c, 'word-tile').find((b) => b.textContent !== first));
  },
  wordProblem: (c) => {
    wordInteract(c);
    const answer = Number(findAll(c, 'block-stack')[0].dataset.count);
    tap(findAll(c, 'wp-token').find((t) => Number(t.dataset.value) !== answer));
  },
  feedx: (c) => {
    const missing = /^(\d+) is (\d+) and/.exec(one(c, 'fx-prompt').textContent);
    const value = missing
      ? Number(missing[1]) - Number(missing[2])
      : findAll(c, 'block-stack').reduce((t, s) => t + Number(s.dataset.count), 0);
    if (one(c, 'fx-join')) tap(one(c, 'fx-join'));
    tap(findAll(c, 'fx-token').find((t) => Number(t.dataset.value) !== value));
  },
  moreLess: (c) => {
    const towers = findAll(c, 'mm-tower');
    const counts = towers.map((t) => Number(findAll(t, 'block-stack')[0].dataset.count));
    const more = /more/.test(one(c, 'cp-prompt').textContent);
    const pick = more ? Math.max(...counts) : Math.min(...counts);
    tap(towers[counts.indexOf(pick) === 0 ? 1 : 0]);
  },
  numberTrain: (c) => {
    const need = Number(one(c, 'nt-active').dataset.need);
    for (let i = 0; i < (need === 1 ? 2 : 1); i += 1) tap(one(c, 'nt-tray'));
    tap(one(c, 'nt-done'));
  },
};

const flush = () => new Promise((r) => { setImmediate(r); });
const onScreen = (c) => Object.keys(solve).find((id) => one(c, solve[id][0]));

function playThrough(container, id) {
  for (let round = 0; round < 6; round += 1) {
    solve[id][1](container);
    mock.timers.tick(6000);
  }
}

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

test('the solvers cover every registered game', () => {
  assert.deepEqual(Object.keys(solve).sort(), Object.keys(GAMES).sort());
});

Object.keys(GAMES).forEach((id, n) => {
  test(`${id}: enter, complete, exit and resume keep the learner data`, async () => {
    const container = makeContainer();

    // Exit after one round: partial result, nothing fires later.
    let done = 0;
    const handle = GAMES[id].play(container, 3, () => { done += 1; });
    solve[id][1](container);
    const partial = handle.stop();
    assert.equal(partial.stars, 1);
    mock.timers.tick(10000);
    assert.equal(done, 0);

    // Launch the app at this game's slot, with earlier progress already saved.
    const sessions = Array.from({ length: 60 }, (_, s) => s).find((s) => planSession({ sessions: s }).includes(id));
    const slot = planSession({ sessions }).indexOf(id);
    const storage = memoryStorage();
    const before = {
      ...loadState(storage), sessions, stars: 40, xp: 95, streak: 4, difficulty: { count: 3, feed: 4 }, countPlays: 2,
      placement: { done: true, mode: 'parent', date: '2026-12-01' }, todayProgress: { date: DATE, done: slot },
    };
    saveState(storage, before);
    const options = { calmMs: 0, levelUpMs: 0, danceBreakMs: 0 };
    const first = await import(`../src/session.js?a=${n}`);
    first.runSession(container, storage, NOW, options);
    assert.equal(onScreen(container), id);
    solve[id][1](container);
    assert.deepEqual(loadState(storage), before, 'leaving mid-game changes nothing');

    // App killed mid-game, then relaunched: same game, and it can be finished.
    mock.timers.reset();
    mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    const relaunched = await import(`../src/session.js?b=${n}`);
    let finished = false;
    relaunched.runSession(container, storage, NOW, { ...options, onDone: () => { finished = true; } });
    assert.equal(onScreen(container), id);
    playThrough(container, id);
    await flush();
    const after = loadState(storage);
    assert.equal(after.stars, 46);
    assert.deepEqual(after.placement, before.placement);
    if (slot < 2) assert.deepEqual(after.todayProgress, { date: DATE, done: slot + 1 });

    for (let i = 0; i < 20 && !finished; i += 1) {
      const next = onScreen(container);
      if (next) playThrough(container, next);
      mock.timers.tick(10);
      await flush();
    }
    assert.equal(finished, true);
    const end = loadState(storage);
    assert.equal(end.stars, 40 + 6 * (3 - slot));
    assert.equal(end.sessions, sessions + 1);
    assert.equal(end.lastSessionDate, DATE);
    assert.equal(end.todayProgress, null);
    assert.equal(findAll(container, 'locked').length, 1);
  });
});

Object.keys(stumble).forEach((id) => {
  test(`${id}: correct counts rounds solved on the first try, stars stay unconditional`, () => {
    const run = (retry) => {
      const container = makeContainer();
      let result = null;
      GAMES[id].play(container, 3, (r) => { result = r; });
      for (let round = 0; round < 6; round += 1) {
        if (retry) stumble[id](container);
        solve[id][1](container);
        mock.timers.tick(6000);
      }
      return result;
    };
    assert.deepEqual(run(false), { correct: 6, total: 6, stars: 6 });
    assert.deepEqual(run(true), { correct: 0, total: 6, stars: 6 });
  });
});

test('traceShapes: lifting the finger and pressing the glowing dot resumes the trace', () => {
  const container = makeContainer();
  const handle = GAMES.traceShapes.play(container, 3, () => {});
  const shape = /dotted (\w+)!/.exec(one(container, 'cp-prompt').textContent)[1];
  const canvas = one(container, 'trace-canvas');
  const at = ([x, y]) => ({ clientX: x, clientY: y });
  const path = makePath(shape, 36);
  const pressAndTrace = (from, to) => {
    canvas.fire('pointerdown', at(path[from]));
    for (let i = from; i <= to; i += 1) canvas.fire('pointermove', at(path[i]));
    canvas.fire('pointerup');
    mock.timers.tick(400);
  };
  pressAndTrace(0, 10);
  pressAndTrace(10, path.length - 1);
  assert.equal(handle.stop().stars, 1);
});

test('wordBuilder: a wrong letter keeps the placed letters, and two misses highlight the right tile', () => {
  const container = makeContainer();
  GAMES.wordBuilder.play(container, 3, () => {});
  const word = WORDS[one(container, 'word-picture').textContent];
  const tile = (letter) => findAll(container, 'word-tile').find((b) => b.textContent === letter);
  const filled = () => findAll(container, 'word-slot').map((s) => s.textContent).join('');
  tap(tile(word[0]));
  assert.equal(filled(), `${word[0]}__`);
  tap(tile(word[2]));
  assert.equal(filled(), `${word[0]}__`, 'a wrong letter clears nothing');
  assert.equal(findAll(container, 'hint').length, 0);
  tap(tile(word[2]));
  assert.equal(findAll(container, 'hint').length, 1);
  assert.equal(one(container, 'hint').textContent, word[1]);
  tap(tile(word[1]));
  assert.equal(filled(), `${word.slice(0, 2)}_`);
  assert.equal(findAll(container, 'hint').length, 0);
  assert.equal(findAll(container, 'word-reset').length + findAll(container, 'word-check').length, 0);
});

test('letters and firstSounds: two misses highlight the right tile, then the round still scores as slipped', () => {
  for (const id of ['letters', 'firstSounds']) {
    const container = makeContainer();
    const handle = GAMES[id].play(container, 3, () => {});
    mock.timers.tick(400);
    stumble[id](container);
    assert.equal(findAll(container, 'hint').length, 0, `${id} no hint after one miss`);
    stumble[id](container);
    assert.equal(findAll(container, 'hint').length, 1, `${id} hint after two misses`);
    solve[id][1](container);
    assert.equal(handle.stop().stars, 1);
  }
});

test('a wrong answer plays no sound at all', () => {
  const played = [];
  globalThis.Audio = class {
    constructor(src) { this.src = src; }
    cloneNode() { return new globalThis.Audio(this.src); }
    play() { played.push(this.src); return Promise.resolve(); }
  };
  try {
    // takeAway, traceShapes and traceGlyphs have no wrong answer to give; countpop only has one in its look-and-pick rounds.
    const withWrongAnswers = ['memory', 'shapes', 'colours', 'letters', 'firstSounds', 'patterns', 'wordBuilder', 'feedx', 'wordProblem', 'moreLess', 'numberTrain'];
    assert.deepEqual(withWrongAnswers.slice().sort(), Object.keys(stumble).sort());
    for (const id of withWrongAnswers) {
      const container = makeContainer();
      const handle = GAMES[id].play(container, 3, () => {});
      mock.timers.tick(400);
      played.length = 0;
      stumble[id](container);
      assert.ok(played.length >= 1, `${id} made a tap sound`);
      assert.ok(played.every((src) => src === 'assets/audio/kenney-click2.wav'), `${id} plays only the tap sound: ${played}`);
      handle.stop();
    }
  } finally {
    delete globalThis.Audio;
  }
});
