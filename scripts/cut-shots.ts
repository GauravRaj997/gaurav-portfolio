// Close-ups cut from the product screenshots.
// Run after replacing a source image: node scripts/cut-shots.ts
import sharp from 'sharp';

const CUTS = [
  // A close-up on the about page: six whole rows, from what was seen to the reason.
  ['gategard/events', 'look-unsure', 701, 770, 1147, 553],
  // Large on Winter Arc's own page.
  ['winter-arc/90-day-map', 'winter-arc-map', 40, 1030, 1090, 850],
] as const;
for (const [from, to, left, top, width, height] of CUTS) {
  await sharp(`assets/shots/${from}.webp`).extract({ left, top, width, height }).webp({ quality: 92 }).toFile(`src/assets/cuts/${to}.webp`);
}
