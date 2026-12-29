// Close-ups cut from the product screenshots.
// Run after replacing a source image: node scripts/cut-shots.ts
import sharp from 'sharp';

const CUTS = [
  // A close-up on the about page.
  ['gategard/events', 'look-unsure', 944, 733, 944, 629],
  ['igri/admin-activity-log', 'look-log', 770, 180, 800, 533],
  ['winter-arc/focus-set-logger', 'look-next', 0, 1060, 1170, 780],
  ['medread/limitations', 'look-limits', 360, 696, 1296, 864],
  // Large on Winter Arc's own page.
  ['winter-arc/90-day-map', 'winter-arc-map', 40, 1030, 1090, 850],
] as const;
for (const [from, to, left, top, width, height] of CUTS) {
  await sharp(`assets/shots/${from}.webp`).extract({ left, top, width, height }).webp({ quality: 92 }).toFile(`src/assets/cuts/${to}.webp`);
}
