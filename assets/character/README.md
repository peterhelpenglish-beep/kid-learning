# Character sprites

`dino-atlas.webp` is committed: a 4×2 atlas of eight 160×160 frames on a transparent background, described by `sprite-manifest.json` and rendered by `src/sprite.js`. The user-provided character reference is the art-direction source.

The atlas has no outfit variants, so unlocked explorer outfits do not change how Dino looks yet.

## Outfits (asset refresh v2)

Six standalone 512×512 transparent portraits in `outfits/`, one per learner level (1 to 6, the last one stays for higher levels). `src/outfits.js` mirrors `outfits/outfit-manifest.json`; `renderRobot` shows the outfit for the current level everywhere the Dino appears. The atlas poses are no longer used by the avatar; the atlas file stays for reference.
