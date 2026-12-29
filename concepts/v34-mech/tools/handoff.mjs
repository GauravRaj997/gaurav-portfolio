// The page against the metal: three frames before the handover, the handover, three after; and all four edges enlarged.
import { chromium } from '@playwright/test'; import sharp from 'sharp';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] });
await Promise.all([['wide', 1440, 1100], ['tall', 390, 1000]].map(async ([shape, width, height]) => {
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 2 }); await p.goto(`http://127.0.0.1:4936/prototype/g-transformation?shape=${shape}`); await p.waitForFunction(() => document.documentElement.classList.contains('ready')); await p.waitForTimeout(500);
  const F = 1 / 162, off = []; // one frame of 2.7 s at 60 a second
  for (const m of [1 - 3 * F, 1 - 2 * F, 1 - F, 1, 1, 1, 1]) { await p.evaluate((x) => { window.viewer.m(x); }, m); await p.waitForTimeout(40); off.push(await p.evaluate(() => { const o = window.viewer.object(), z = o.plane(), box = document.querySelector('.v-room canvas').getBoundingClientRect(), page = document.querySelector('.page'), r = page.getBoundingClientRect(), a = o.project('glass', -1.12, 1.22, z), c = o.project('glass', 1.12, -1.22, z); return Math.max(Math.abs(a[0] + box.left - r.left), Math.abs(a[1] + box.top - r.top), Math.abs(c[0] + box.left - r.right), Math.abs(c[1] + box.top - r.bottom)); })); }
  console.log(shape, 'largest gap between page and glass, CSS px:', off.map((n) => n.toFixed(3)).join(' '));
  await p.waitForTimeout(600); const r = await p.evaluate(() => { const x = document.querySelector('.page').getBoundingClientRect(); return { x: x.x, y: x.y, w: x.width, h: x.height }; }), s = 46;
  const cuts = [[r.x - s / 2, r.y + r.h / 2], [r.x + r.w - s / 2, r.y + r.h / 2], [r.x + r.w / 2, r.y - s / 2], [r.x + r.w / 2, r.y + r.h - s / 2], [r.x + r.w * .09, r.y + r.h * .06], [r.x + r.w * .84, r.y + r.h * .06], [r.x + r.w * .09, r.y + r.h * .88], [r.x + r.w * .84, r.y + r.h * .88]];
  await sharp({ create: { width: 4 * 374, height: 2 * 374, channels: 3, background: '#f0f' } }).composite(await Promise.all(cuts.map(async ([x, y], i) => ({ input: await sharp(await p.screenshot({ clip: { x, y, width: s, height: s } })).resize(368, 368, { kernel: 'nearest' }).toBuffer(), left: i % 4 * 374, top: Math.floor(i / 4) * 374 })))).jpeg({ quality: 92 }).toFile(`out/edges-${shape}.jpg`);
})); await b.close();
