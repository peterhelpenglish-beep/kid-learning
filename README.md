# Dino Adventurer

A gentle learning adventure for young children. Dino explores a friendly prehistoric world while helping children practise early maths and English.

**Little steps, big discoveries!**

## Design principles
- Short sessions with three small activities; no countdowns or pressure.
- Mistakes are safe: encouraging prompts and gentle hints.
- Progress is based on participation, not accuracy.
- No ads, in-app purchases, combat, scary content, random loot boxes, or competitive scores.
- Calm ending and a clear stop after the daily session.
- Large touch targets and spoken English prompts.

## First release
The existing app foundation is retained: local progress, parent gate, optional Google Sheets sync, placement, and PWA support. The child-facing identity is changing from X Learning to Dino Adventurer. The legacy localStorage keys are intentionally kept so existing progress is not erased.

## Run tests
Requires Node.js 22+:
```sh
npm test
```

## Deploy
The GitHub Actions workflow deploys the `main` branch to GitHub Pages. Preview this feature branch with a pull request first.
