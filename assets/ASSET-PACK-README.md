# Dino Adventurer — visual and audio assets

The Dino atlas, the four world backgrounds and the Cassidy greeting are committed, used by the app and precached by `sw.js`. Not in the repository: `voice-script-next-batch.txt` (the main fixed lines the app speaks are listed as `pending` in `voice-manifest.json`).

## Layout

```
assets/
  character/
    dino-atlas.webp
    sprite-manifest.json
  worlds/
    leafy-valley.webp
    pebble-river.webp
    fossil-garden.webp
    rainbow-sky-island.webp
    world-manifest.json
  voice/
    dino-greeting-cassidy.mp3
    voice-manifest.json
docs/
  DINO-ASSET-CREDITS.md
  DINO-CLAUDE-HANDOFF.md
  DINO-CLAUDE-PROMPT.md
```

The approved Cassidy greeting is a generated/user-approved asset, **not CC0**. The Dino artwork and world scenes are custom assets based on the user's mascot reference, not CC0. Kenney sound effects and the Forest Frolic background loop have their own licence/provenance notices in `assets/audio/`.

## Integration rules

- Sprite atlas frame layout: 4 columns × 2 rows; read the frame metadata from `sprite-manifest.json`.
- The four world images are backgrounds, not sprite sheets.
- Play Cassidy greeting from the local file after the first user interaction; use the device English voice only as a fallback for lines that do not yet have approved recordings.
- Do not replace Cassidy with another voice without approval.
- Cache local audio and image assets in the PWA service worker.
- Do not merge until the assets load in iPad Safari and standalone PWA mode.
