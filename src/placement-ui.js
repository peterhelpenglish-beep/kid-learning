import { loadState, isoDateLocal } from './state.js';
import { levelForXp, armorForLevel } from './levels.js';
import { renderRobot } from './robot.js';
import { cancelSpeech } from './speech.js';
import { el, numberWord, createTapLock, createLifecycle } from './games/common.js';
import { buildQuestions, scorePlacement, shouldStop, savePlacement } from './placement.js';

export const NEXT_MS = 900;
export const DONE_MS = 2500;
export const TAP_GUARD_MS = 400;

function robotBox(storage, className, event) {
  const box = el('div', className);
  box.innerHTML = renderRobot(armorForLevel(levelForXp(loadState(storage).xp)), event);
  return box;
}

export function showFirstRun(container, storage, onPlay, onParent) {
  const screen = el('div', 'screen first-run');
  const play = el('button', 'btn', 'Play with Dino');
  play.type = 'button';
  play.addEventListener('click', onPlay);
  const parent = el('button', 'btn-small first-run-parent', 'Phụ huynh chọn mức');
  parent.type = 'button';
  parent.addEventListener('click', onParent);
  screen.append(robotBox(storage, 'robot-big wave', 'start'), el('h1', 'title', "Hi! I'm Dino"), play, parent);
  container.innerHTML = '';
  container.append(screen);
}

function cells(count) {
  const group = el('div', 'cell-group a');
  for (let i = 0; i < count; i += 1) group.append(el('span', 'cell'));
  return group;
}

function promptFor(q) {
  const prompt = el('div', 'fx-prompt');
  if (q.kind === 'count') {
    prompt.append(el('div', 'pl-text', 'How many?'), cells(q.answer));
    return { prompt, speech: 'How many?' };
  }
  if (q.kind === 'numeral') {
    const word = numberWord(q.answer);
    prompt.append(el('div', 'pl-text', 'Tap the number'), el('div', 'fx-sum', word));
    return { prompt, speech: `Tap the number ${word}` };
  }
  const row = el('div', 'fx-cells');
  const second = cells(q.b);
  second.classList.add('b');
  row.append(cells(q.a), el('span', 'fx-plus', '+'), second);
  prompt.append(el('div', 'fx-sum', `${q.a} + ${q.b}`), row);
  return { prompt, speech: `${numberWord(q.a)} plus ${numberWord(q.b)}` };
}

export function runPlacement(container, storage, now, onDone, rng = Math.random) {
  const questions = buildQuestions(rng);
  const answers = [];
  const tryTap = createTapLock();
  const life = createLifecycle();

  function finish() {
    const levels = scorePlacement(answers);
    savePlacement(storage, 'child', levels, isoDateLocal(now));
    const screen = el('div', 'screen');
    screen.append(robotBox(storage, 'robot-big pop', 'done'), el('h1', 'title', "Great job! Let's go!"));
    container.innerHTML = '';
    container.append(screen);
    life.say("Great job! Let's go!");
    life.later(() => {
      life.stop();
      onDone();
    }, DONE_MS);
  }

  function show() {
    const q = questions[answers.length];
    const root = el('div', 'game placement');
    const dots = el('div', 'star-bar');
    dots.setAttribute('aria-hidden', 'true');
    questions.forEach((_, i) => dots.append(el('span', i < answers.length ? 'star-pip on' : 'star-pip', '\u25CF')));
    const stage = el('div', 'game-stage');
    const tray = el('div', 'fx-tray');
    const status = el('div', 'pl-text pl-status', '');
    const { prompt, speech } = promptFor(q);
    // Tapping Dino repeats the question, so it is playable without reading or sound.
    const robot = robotBox(storage, 'robot-small pl-robot', 'question');
    robot.addEventListener('click', () => life.say(speech));
    stage.append(robot, prompt, status);
    root.append(dots, stage, tray);
    container.innerHTML = '';
    container.append(root);
    life.say(speech);

    let answered = false;
    let ready = false;
    life.later(() => { ready = true; }, TAP_GUARD_MS);
    q.choices.forEach((value) => {
      const choice = el('button', 'token pl-choice', String(value));
      choice.type = 'button';
      choice.dataset.value = String(value);
      choice.addEventListener('click', () => {
        if (!ready || answered || life.finished || !tryTap()) return;
        answered = true;
        answers.push({ kind: q.kind, correct: value === q.answer });
        status.textContent = 'Okay!';
        life.say('Okay!');
        life.later(() => {
          if (shouldStop(answers) || answers.length >= questions.length) finish();
          else show();
        }, NEXT_MS);
      });
      tray.append(choice);
    });
  }

  show();

  return {
    stop() {
      life.stop();
      cancelSpeech();
    },
  };
}
