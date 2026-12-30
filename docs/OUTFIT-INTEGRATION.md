# Dino outfit progression integration

Use the six standalone transparent sprites in `assets/character/outfits/` as the Dino's complete character image. These are outfit variants of the same mascot, not animation frames and not clothing overlays.

## Required behavior

- Read `outfit-manifest.json` and use the existing learner level/progression value in the app.
- Display the highest outfit whose `unlock_level` is less than or equal to the learner's current level.
- Keep Level 1 Explorer as the fallback if the saved level is missing, invalid or below 1.
- Re-render the Dino immediately when the level-up state changes, so the child sees the new outfit at the level-up moment.
- Do not create a separate XP system or change existing level thresholds. Reuse the current progression logic.
- Keep previous outfits available as the child progresses; do not overwrite earlier unlocked assets.
- Precache all six images in the service worker so outfit changes work offline.
- Add tests for levels 1 through 6, missing/invalid levels, and switching outfits after a level-up.

## Level mapping

| Existing learner level | Dino outfit | Asset |
|---:|---|---|
| 1 | Explorer | `dino-outfit-01-explorer.webp` |
| 2 | Forest Gardener | `dino-outfit-02-forest-gardener.webp` |
| 3 | River Ranger | `dino-outfit-03-river-ranger.webp` |
| 4 | Fossil Scientist | `dino-outfit-04-fossil-scientist.webp` |
| 5 | Sky Aviator | `dino-outfit-05-sky-aviator.webp` |
| 6+ | Rainbow Hero | `dino-outfit-06-rainbow-hero.webp` |

Do not make the outfit selection accuracy-based. The project uses gentle participation/progression rewards.
