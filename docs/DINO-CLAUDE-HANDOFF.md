# Dino Adventurer — Claude handoff

Work on branch `feature/dino-adventurer-m2-game-experience`. PR #3 targets `main` and is intentionally draft.

## Current repository state
- The 10-game foundation, daily three-activity rotation and four-world progression are on the branch.
- Kenney CC0 UI/reward sounds and the CC0 Forest Frolic Loop are committed.
- Latest previously recorded CI run passed 155 tests. Re-run CI after each new change.
- Visual/voice binary files are **not yet committed**. Their expected import paths are in `assets/ASSET-PACK-README.md`.
- Manual iPad Safari / installed PWA validation remains outstanding.

## Asset import
Obtain the companion Dino Adventurer visual/audio ZIP from the ChatGPT conversation. Extract at repository root, preserving the `assets/character`, `assets/worlds`, `assets/voice`, and `docs` paths. Confirm the binary files exist and verify the manifests before committing.

## Integration
1. Render the sprite atlas as eight separate states (idle, walk 1/2, laugh, wave, think, point and run/celebrate). Use crisp contain scaling and preserve transparency/aspect ratio.
2. Use the four world WebP images as scene backgrounds; keep foreground play controls independent.
3. Integrate the Cassidy greeting as a local MP3. Trigger playback only after a user gesture; reuse/cache the audio element. Use a device voice only for unrecorded lines.
4. Add the included voice script as a production checklist. Do not claim the additional lines have been generated.
5. Include every asset in service worker precache and bump the cache version.
6. Validate that all game modules can be entered, completed, exited and resumed without losing learner data.
7. Run tests, then validate on physical iPad Safari and installed PWA before changing PR from draft.

Do not erase existing localStorage learner keys, placement results, daily lock or sync settings. Do not merge without the user's explicit approval.
