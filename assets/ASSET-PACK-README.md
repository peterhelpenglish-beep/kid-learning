# Dino Adventurer — visual and audio assets

This repository contains the game foundation and CC0 audio assets. The companion visual/voice binary pack has been prepared in the ChatGPT working session, but **the WebP and Cassidy MP3 binaries are not yet committed to this branch**. Do not infer that a listed target exists until it appears in the Git tree.

## Intended import layout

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
    voice-script-next-batch.txt
docs/
  DINO-ASSET-CREDITS.md
  DINO-CLAUDE-HANDOFF.md
  DINO-CLAUDE-PROMPT.md
```

The ZIP supplied in the ChatGPT conversation contains the visual pack. Extract it at the repository root so the paths above are preserved. The approved Cassidy greeting is a generated/user-approved asset, **not CC0**. The Dino artwork and world scenes are custom assets based on the user's mascot reference, not CC0. Kenney sound effects and the Forest Frolic background loop have their own licence/provenance notices in `assets/audio/`.

## Integration rules

- Sprite atlas frame layout: 4 columns × 2 rows; read the frame metadata from `sprite-manifest.json`.
- The four world images are backgrounds, not sprite sheets.
- Play Cassidy greeting from the local file after the first user interaction; use the device English voice only as a fallback for lines that do not yet have approved recordings.
- Do not replace Cassidy with another voice without approval.
- Cache local audio and image assets in the PWA service worker.
- Do not merge until the assets load in iPad Safari and standalone PWA mode.
