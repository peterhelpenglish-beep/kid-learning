import { loadState, saveState, hasPlacementKey } from './state.js';
import { enqueue } from './sync.js';
import { randInt } from './games/common.js';
import { makeChoices, maxSum } from './games/feedx.js';
import { maxTarget } from './games/countpop.js';

const MAX_LEVEL = 10;

// Lowest game level whose limit reaches `need`, capped at the top level.
function lowestLevel(limit, need) {
  for (let level = 1; level <= MAX_LEVEL; level += 1) if (limit(level) >= need) return level;
  return MAX_LEVEL;
}

export const PARENT_COUNT_LEVELS = [
  { label: 'Chưa biết', level: 1 },
  { label: 'Đếm 1-10', level: lowestLevel(maxTarget, 10) },
  { label: 'Đếm 1-20', level: lowestLevel(maxTarget, 20) },
];

export const PARENT_ADD_LEVELS = [
  { label: 'Chưa', level: 1 },
  { label: 'Trong 5', level: lowestLevel(maxSum, 5) },
  { label: 'Trong 10', level: lowestLevel(maxSum, 10) },
];

function question(kind, answer, rng, extra) {
  return { kind, answer, choices: makeChoices(answer, rng), ...extra };
}

function addition(kind, minSum, maxSum, rng) {
  const sum = randInt(rng, minSum, maxSum);
  const a = randInt(rng, 1, sum - 1);
  return question(kind, sum, rng, { a, b: sum - a });
}

export function buildQuestions(rng = Math.random) {
  return [
    question('count', randInt(rng, 1, 3), rng),
    question('count', randInt(rng, 4, 6), rng),
    question('count', randInt(rng, 7, 10), rng),
    question('numeral', randInt(rng, 1, 10), rng),
    addition('add5', 2, 5, rng),
    addition('add5', 2, 5, rng),
    addition('add10', 6, 10, rng),
    addition('add10', 6, 10, rng),
  ];
}

const right = (answers, ...kinds) => answers.filter((a) => a.correct && kinds.includes(a.kind)).length;

export function scorePlacement(answers) {
  let count = Math.min(7, 1 + 2 * right(answers, 'count', 'numeral'));
  // answers[2] is the 7-10 counting question: passing it must reach a level that counts to 10.
  if (answers[2] && answers[2].correct) count = Math.max(count, lowestLevel(maxTarget, 10));
  const add5 = right(answers, 'add5');
  const add10 = right(answers, 'add10');
  const feed = add10 > 0 ? Math.min(6, 3 + add10 + add5) : 1 + add5;
  return { count, feed };
}

export function shouldStop(answers) {
  const n = answers.length;
  return n >= 2 && !answers[n - 1].correct && !answers[n - 2].correct;
}

export function savePlacement(storage, mode, levels, isoDate) {
  const state = loadState(storage);
  saveState(storage, {
    ...state,
    difficulty: { count: levels.count, feed: levels.feed },
    placement: { done: true, mode, date: isoDate },
  });
  enqueue(storage, {
    type: 'placement_done',
    at: new Date().toISOString(),
    data: { mode, count: levels.count, feed: levels.feed },
  });
}

// Players saved before placement existed keep their levels and skip the diagnosis.
export function adoptExistingPlayer(storage, isoDate) {
  const state = loadState(storage);
  if (state.placement || hasPlacementKey(storage) || (state.sessions <= 0 && state.xp <= 0)) return false;
  saveState(storage, { ...state, placement: { done: true, mode: 'child', date: isoDate } });
  return true;
}
