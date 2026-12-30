# Roadmap games completion plan

**Goal:** add the games the roadmap still lacks (tracing letters and numbers, letters K-Z and lowercase, subtraction, more/less, number train with missing numbers, spoken word problems) on top of the 10 existing games.

**Tech:** vanilla JS ES modules, no build, `npm test` (node --test). Source of truth for patterns: `src/games/letters.js`, `src/games/trace-shapes.js`, `src/games/feedx.js`, `src/games/common.js`, `tests/all-games.test.js`, `tests/helpers/fake-dom.js`.

## Global constraints (every task)
- Child-facing text English; parent-facing text Vietnamese; code and identifiers English, no explanatory comments except a one-line "why" where non-obvious.
- Game module contract: `export function play(container, level, onDone, armor='training')` returning `{ stop() }` that returns `{correct,total,stars}`; `onDone({correct,total,stars})` exactly once; 6 rounds (`ROUNDS`); star per completed round, never removed; `correct` = rounds solved on the first try.
- No timers shown, no wrong-answer sound, no flashing, no punishment. A wrong tap says "Try again" and after 2 misses on a round the correct answer is highlighted. Touch targets at least 88px. Speech via `say`, with the same text on screen.
- Left-to-right: tracing always starts at a green dot with an arrow pointing the writing direction; sequences read left to right.
- Only `countpop` and `feedx` adapt stored difficulty (`ADAPTIVE` in `src/session.js`); every new game gets `key: 'count'` or `'feed'` in `GAMES` but must not change stored levels.
- Register each new game in `GAMES`, `GAME_INFO` (icon, name, detail) and a world pool in `WORLD_GAMES` (`src/session.js`), add its file to `FILES` in `sw.js`, add a solver to `tests/all-games.test.js`, and a lifecycle test (stop() clears timers, double onDone impossible).
- TDD: pure logic (round generation, path/progress) is exported and unit-tested first; watch tests fail first. Run `npm test` before each commit. One commit per task, trailers:
  `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` and `Claude-Session: https://claude.ai/code/session_01RHmKu5tkjotFwf9Rg2Ba7w`.
- Branch `feature/roadmap-games`; never touch `main`; push fast-forward only with `git push origin feature/roadmap-games`.
- World pools after all tasks (each at least 3 games): valley `countpop,feedx,memory,colours,moreLess,numberTrain`; river `countpop,feedx,takeAway,numberTrain,letters,firstSounds`; fossil `letters,firstSounds,shapes,patterns,traceGlyphs,traceShapes`; sky `wordBuilder,wordProblem,letters,takeAway,traceGlyphs,patterns`. Update `planSession` tests accordingly.

## Task 1: traceGlyphs (Trace Letters & Numbers) in `src/games/trace-glyphs.js`
Digits 0-9 and capital A-Z, then lowercase a-z from level 7. Glyph data = ordered strokes, each a polyline in a 0-100 box, written in the usual manuscript direction (top to bottom, left to right); multi-stroke glyphs show the next stroke's start dot after a stroke is finished. Reuse the progress logic of `trace-shapes.js` (`getTraceProgress`, `pressProgress`); lifting the finger keeps progress; pressing near the glowing dot resumes. Level picks the pool: 1-2 simple strokes (1,7,L,I,T,O,C,0), 3-5 more digits and E,F,H,V,U,S, 6+ full set. Prompt "Trace the number 3" / "Trace the letter B". Info: icon 🔡, name "Trace Letters", detail "Trace numbers and letters". Mirror-prone glyphs (b d p q 6 9 2 5 S Z N) must show the start dot and arrow clearly; add a test that every glyph's first point is the start dot and every stroke has at least 2 points.

## Task 2: letters A-Z, lowercase, first sounds A-Z
`letters.js`: pool grows with level so level 10 reaches all 26 letters (A-F early, G-M mid, N-Z late) with a word per letter (K Kite, L Lion, M Moon, N Nest, O Orange, P Pig, Q Queen, R Rain, S Sun, T Tree, U Umbrella, V Van, W Water, X Xylophone, Y Yellow, Z Zebra); from level 6 some rounds show a capital and ask for its small letter (and the reverse), with `b/d/p/q` never offered together unless level 9+. `first-sounds.js`: extend to all letters with picture emoji; keep existing behaviour for A-J. Keep `makeRound` exports and existing tests green; add tests for pool growth, case rounds, no duplicate options, target always in options.

## Task 3: takeAway and moreLess
`src/games/take-away.js` (🍎 "Take Away", "Dino eats some fruit"): start n items (n up to 5 at level 1, up to 10 at level 10), some fly away or are eaten, answer by tapping a number token; answer never negative; equal to the existing token pattern in feedx. `src/games/more-less.js` (⚖️ "More or Less"): two groups of emoji up to 10, prompt alternates "Which has more?" / "Which has fewer?"; groups never equal until level 8 and never when asking more/fewer unless a third option "Same" is offered; difference grows smaller with level. Tests: generators (no negatives, answers correct, differences by level), solvers.

## Task 4: numberTrain and wordProblem
`src/games/number-train.js` (🚂 "Number Train"): a train of 5-6 cars left to right with numbers, 1-2 cars empty (gap grows with level, counting by 1s up to 20; from level 7 also counting down); child taps the right number to fill each gap in order. `src/games/word-problem.js` (🧮 "Dino Stories"): spoken story "Dino has 2 apples. He finds 3 more apples. How many apples now?" with emoji and the same sentence on screen; adds within 10 first, subtract ("eats 1") from level 4, mix from level 6; the answer by tapping a number token. Tests: generators (sequence correct, gaps valid, answers in 0-10), solvers.

## Task 5: integration and docs
World pools as above; `GAME_INFO` complete; `README` game list; sheet `docs/sheet-setup.md` unchanged unless a new event type is added (do not add one). Whole-suite and headless-Chrome smoke test of each new game at 1180x820 and 820x1180 (no overflow, no console errors).
