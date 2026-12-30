# Roadmap games completion plan

**Goal:** add the games the roadmap still lacks (tracing letters and numbers, letters K-Z and lowercase, subtraction, more/less, number train with missing numbers, spoken word problems) on top of the 10 existing games.

**Tech:** vanilla JS ES modules, no build, `npm test` (node --test). Source of truth for patterns: `src/games/letters.js`, `src/games/trace-shapes.js`, `src/games/feedx.js`, `src/games/common.js`, `tests/all-games.test.js`, `tests/helpers/fake-dom.js`.

## Global constraints (every task)
- Child-facing text English; parent-facing text Vietnamese; code and identifiers English, no explanatory comments except a one-line "why" where non-obvious.
- Game module contract: `export function play(container, level, onDone, armor='training')` returning `{ stop() }` that returns `{correct,total,stars}`; `onDone({correct,total,stars})` exactly once; 6 rounds (`ROUNDS`); star per completed round, never removed; `correct` = rounds solved on the first try.
- No timers shown, no wrong-answer sound, no flashing, no punishment. A wrong tap says "Try again" and after 2 misses on a round the correct answer is highlighted. Touch targets at least 88px. Speech via `say`, with the same text on screen.
- Tap-first interaction (no required dragging); numerals always printed with colours.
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

## Design decision (Peter chose "C", 2026-12-30)
Numbers are concrete block stacks the child builds, joins and splits (idea borrowed from how Numberblocks teaches composition; no characters, names, art, music or colours-as-identity copied). The three new math games below use this, and Count & Pop and Feed Dino are reworked the same way (Tasks 6 and 7) while keeping their ids, adaptive keys, level semantics and exported pure helpers used by placement and tests.

Shared module `src/games/blocks.js` (Task 3): `blockColour(n)` (distinct hue per 1-10, numeral always printed too, never colour alone), `renderStack(n, opts)` returning DOM for n unit cubes laid out in rows of 5 filled bottom row first left to right (a ten-frame feel: "5 and a bit"), with the numeral above; pure `layout(n)` returning `[row, col]` cells (unit-tested). Every interaction works with a single tap (tap a block or tray to move it); dragging is NOT required. Cubes at least 44px, tap targets (stack, tray, token) at least 88px. Counting aloud: each cube added or removed is spoken as its running number via `say`. Reduced motion respected (no required animation).

## Task 3: blocks.js + takeAway
`src/games/take-away.js` (🍎 "Dino Eats Blocks"): a stack of n blocks, "Dino is hungry. Take away 3!" The child taps 3 blocks one by one (each tapped block goes into Dino's mouth, spoken running count "1, 2, 3"), then "7 take away 3 is 4" and the remaining stack shows 4. Wrong amount of taps never fails: if the child taps beyond the request, the extra block returns and Dino says "Just 3, try again". Level 1-3: n up to 5, take 1-2; level 10: n up to 10, take up to 9. Never negative. First-try correct = no extra taps. Pure `makeRound(level,rng)` exported and tested.

## Task 4: moreLess and numberTrain
`src/games/more-less.js` (⚖️ "Tall Towers"): two stacks side by side (1-10), "Which tower has more blocks?" or "Which has fewer?" (alternate); tap the tower. If equal (only from level 8): a third big button "Same" is shown. Difference shrinks with level (level 1: difference at least 3). Stacks use the same layout so the child can also see the shape. `src/games/number-train.js` (🚂 "Number Train"): a train of 5-6 cars left to right, each car holds the block stack for its number (stairs), 1-2 cars empty; the child taps blocks from a tray to build the missing car (count aloud), or at level 1-3 a "?" car shows its numeral and the child adds that many blocks; gap grows with level; counting by 1 up to 10 (level 10: up to 20 shown as ten-frame rows), from level 7 also counting down. Pure generators exported and tested.

## Task 5: wordProblem
`src/games/word-problem.js` (🧮 "Dino Stories"): spoken and printed story; two groups of emoji items (3 apples and 2 apples) shown as two stacks of block-style tiles; the child taps "Put together" (add) and the stacks merge into one with a count aloud, then picks the total number from tokens; subtract stories ("eats 2") from level 4 reuse take-away interaction; mixed from level 6; totals within 10. Pure `makeRound` exported and tested.

## Task 6: rework Count & Pop (`countpop`) as "Build the number"
Keep id `countpop`, key `count`, adaptive. Level meaning unchanged (count up to level-based n, up to 20 at level 10, `makeRound`-style exports kept or adapted with tests updated). New interaction: the prompt "Let's build 6!", the child taps the tray to add blocks one by one (counting aloud) until the stack matches; at higher levels a subitising round first flashes the stack for 1.5 seconds (not a timer; no countdown shown) and the child taps the matching numeral token; if unsure a "Look again" button shows it again. 2 misses highlight the right answer. Placement and parent levels keep working (placement tests unchanged and green).

## Task 7: rework Feed Dino (`feedx`) as "Join the blocks"
Keep id `feedx`, key `feed`, adaptive, sums within 10 as now (level semantics unchanged, exported helpers kept). New interaction: "2 and 3, how many?": two stacks, the child taps "Join" and they merge into one stack (counting aloud), then picks the numeral token for the total (or taps Split to see the two parts again). Part-part-whole variant from level 5: "5 is 2 and ...?" (a missing part). Placement tests unchanged and green.

## Task 8: integration and docs
World pools as above (traceGlyphs already in fossil and sky); `GAME_INFO` complete; replace emoji that older iPads cannot render (X: use 📦 Box for the final x sound), `README` game list; headless-Chrome smoke test of every new or reworked game at 1180x820 and 820x1180 (no overflow, no console errors), whole suite green.
