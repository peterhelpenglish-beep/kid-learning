const DIR = 'assets/character/outfits/';

export const OUTFITS = [
  { id: '01_explorer', name: 'Explorer', level: 1, src: `${DIR}dino-outfit-01-explorer.webp` },
  { id: '02_forest_gardener', name: 'Forest Gardener', level: 2, src: `${DIR}dino-outfit-02-forest-gardener.webp` },
  { id: '03_river_ranger', name: 'River Ranger', level: 3, src: `${DIR}dino-outfit-03-river-ranger.webp` },
  { id: '04_fossil_scientist', name: 'Fossil Scientist', level: 4, src: `${DIR}dino-outfit-04-fossil-scientist.webp` },
  { id: '05_sky_aviator', name: 'Sky Aviator', level: 5, src: `${DIR}dino-outfit-05-sky-aviator.webp` },
  { id: '06_rainbow_hero', name: 'Rainbow Hero', level: 6, src: `${DIR}dino-outfit-06-rainbow-hero.webp` },
];

export function outfitForLevel(level) {
  const n = typeof level === 'number' && Number.isFinite(level) ? Math.floor(level) : 1;
  const unlocked = OUTFITS.filter((o) => o.level <= n);
  return unlocked.length ? unlocked[unlocked.length - 1] : OUTFITS[0];
}
