# Prompt for Claude

Continue Dino Adventurer on `feature/dino-adventurer-m2-game-experience`. First import the companion visual/audio ZIP from the user, extracting at repository root. Confirm these files exist: `assets/character/dino-atlas.webp`, four files under `assets/worlds/`, and `assets/voice/dino-greeting-cassidy.mp3`. Read the manifests and `docs/DINO-CLAUDE-HANDOFF.md`.

Implement the mascot as a real 8-frame stateful sprite (not CSS recolours of one still image), use the four world backgrounds in their matching scenes, integrate Cassidy's greeting as a local offline-capable MP3, and cache every binary asset in the PWA. Keep the best device English voice only as a fallback for the scripted lines not yet recorded. Preserve all existing learner state and parent controls.

Run the complete test suite and add tests for asset paths, audio fallback and sprite state mapping. Then manually test iPad Safari and installed PWA. Keep the PR draft until these checks pass. Do not change the voice to another provider/character without user approval, and do not merge to main.
