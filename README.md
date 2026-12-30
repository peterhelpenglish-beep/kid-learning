# Dino Adventurer

A gentle learning adventure for young children. Dino explores a friendly prehistoric world while helping children practise early maths and English.

**Little steps, big discoveries!**

## Design principles
- Three short activities in each daily session, with gentle movement breaks between them.
- Mistakes are safe: encouraging prompts and gentle hints.
- Progress is based on participation, not accuracy.
- No ads, in-app purchases, combat, scary content, random loot boxes, countdowns, or competitive scores.
- Calm ending and a clear stop after the daily session.
- Large touch targets and spoken English prompts.

## Worlds
1. Leafy Valley — counting, colours, comparing and number trains.
2. Pebble River — adding, taking away, first letters and sounds.
3. Fossil Garden — letters, sounds, shapes, patterns and tracing.
4. Rainbow Sky Island — CVC words, little story problems and tracing letters and numbers.

## Games
Numbers are concrete block stacks (rows of five, filled from the bottom left) that the child builds, joins and splits, shown with a printed numeral and a colour wherever the number is not the answer (a quick look at a stack, a missing car or a left-over stack hides it); colour is never the only cue. Everything works with a single tap; no dragging.

| Game | What it teaches |
| --- | --- |
| Count & Pop | Build the number with blocks; quick looks at a stack (subitising) at higher levels |
| Feed Dino (Join the blocks) | Join two stacks, split them again, find a missing part |
| Dino Eats Blocks | Subtraction: take blocks away and say what is left |
| Tall Towers | More, fewer and same, by comparing two stacks |
| Number Train | Counting up and down, building the missing car |
| Dino Stories | Spoken add and take-away story problems |
| Memory Match, Shape Hunt, Colour Quest, Pattern Path | Memory, shapes, colours and patterns |
| Letter Hunt, First Sounds | Letters A-Z, small and capital, and first sounds (x is the last sound of Box) |
| Word Builder | Building little CVC words |
| Trace Shapes, Trace Letters | Tracing shapes, numbers and letters from a green start dot in writing direction |

The map advances after every 15 completed sessions. This is a gentle pacing aid, not a deadline.

## First release
The app retains the original progress storage keys, local progress, parent gate, optional Google Sheets sync, placement flow, and PWA support. Existing X Learning data is not intentionally erased by the rebrand.

## Open on iPad

After the pull request is merged and GitHub Pages has deployed, open the project URL in Safari:

`https://peterhelpenglish-beep.github.io/kid-learning/`

Choose **Share → Add to Home Screen** to launch Dino Adventurer in standalone mode.

## Run tests
Requires Node.js 22+:
```sh
npm test
```

## Deploy
The GitHub Actions workflow deploys the `main` branch to GitHub Pages. Review the feature branch and merge the pull request to release it.
