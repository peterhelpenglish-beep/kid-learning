import { loadState, saveState } from './state.js';
import { enqueue } from './sync.js';
import { randInt } from './games/common.js';
import { makeChoices } from './games/feedx.js';

export const PARENT_COUNT_LEVELS = [
  { label: 'Chưa biết', level: 1 },
  { label: 'Đếm 1-10', level: 3 },
  { label: 'Đếm 1-20', level: 7 },
];

export const PARENT_ADD_LEVELS = [
  { label: 'Chưa', level: 1 },
  { label: 'Trong 5', level: 3 },
  { label: 'Trong 10', level: 5 },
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
  const count = Math.min(7, 1 + 2 * right(answers, 'count', 'numeral'));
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
