// Crops the screenshots the X-rays are drawn over. The plates are drawn in these crops' own pixels, so the numbers here are fixed.
// Run after replacing a source image: node scripts/cut-shots.ts
import sharp from 'sharp';

const CUTS = [
  ['igri/leaderboard', 'igri-leaderboard', 210, 0, 1500, 850],
  ['igri/mobile-leaderboard', 'igri-leaderboard-phone', 0, 0, 780, 1150],
  ['igri/admin-enter-results', 'igri-results', 0, 0, 1640, 1025],
  ['igri/admin-activity-log', 'igri-log', 0, 0, 1640, 760],
  ['gategard/live-view', 'gategard-gate', 38, 287, 1574, 885],
  ['gategard/live-view', 'gategard-gate-phone', 38, 287, 620, 885],
  // Close-ups on the about page.
  ['gategard/events', 'look-unsure', 944, 733, 944, 629],
  ['igri/admin-activity-log', 'look-log', 770, 180, 800, 533],
  ['winter-arc/focus-set-logger', 'look-next', 0, 1060, 1170, 780],
  ['medread/limitations', 'look-limits', 360, 696, 1296, 864],
] as const;
for (const [from, to, left, top, width, height] of CUTS) {
  await sharp(`assets/shots/${from}.webp`).extract({ left, top, width, height }).webp({ quality: 92 }).toFile(`src/assets/cuts/${to}.webp`);
}
