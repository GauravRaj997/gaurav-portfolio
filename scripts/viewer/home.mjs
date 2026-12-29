// node scripts/viewer/home.mjs WxH[:tall] ... : the real homepage. Scrolls to the product with wheel steps, photographs the opening as it plays, then logic, data and the way back.
import { chromium } from '@playwright/test'; import sharp from 'sharp'; import fs from 'node:fs';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] });
await Promise.all(process.argv.slice(2).map(async (size) => {
  const [w, h] = size.split('x').map(Number), p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: w < 500, isMobile: w < 500, deviceScaleFactor: w < 500 ? 2 : 1 }); fs.mkdirSync('review/home', { recursive: true });
  p.on('pageerror', (e) => console.log(size, 'ERR', e.message));
  await p.goto('http://127.0.0.1:4936/?probe'); await p.waitForFunction(() => window.probe, null, { timeout: 40000 }); await p.waitForTimeout(1200);
  const at = (win) => p.evaluate((x) => { const c = document.querySelector('#stage'); scrollTo({ top: c.offsetTop + x * document.querySelector('.pin').offsetHeight, behavior: 'instant' }); }, win), shots = [], snap = async (n) => { shots.push([n, await p.screenshot({ type: 'jpeg', quality: 90 })]); };
  const tall = w < 900 && h > w, stop = tall ? [1.7, 2.3, 2.9, 3.62] : [1.95, 2.65, 3.3, 4.1];
  await at(stop[0] * .5); await p.waitForTimeout(600); await at(stop[0]);
  for (const want of [.1, .3, .5, .7, .82, .97, 1]) { await p.waitForFunction((x) => window.probe.object.state.wake >= x, want, { timeout: 15000 }); await snap('open' + want); }
  await p.waitForTimeout(700); await snap('live'); const probe = await p.evaluate(() => { const o = window.probe.object, r = document.querySelector('.page').getBoundingClientRect(), box = document.querySelector('.set canvas').getBoundingClientRect(), a = o.project('face', -1.12, 1.22, 0), c = o.project('face', 1.12, -1.22, 0); return { dom: [r.left, r.top, r.right, r.bottom].map((n) => +n.toFixed(2)), metal: [a[0] + box.left, a[1] + box.top, c[0] + box.left, c[1] + box.top].map((n) => +n.toFixed(2)) }; }); console.log(size, JSON.stringify(probe));
  await at(stop[1]); await p.waitForTimeout(1500); await snap('logic'); await at(stop[2]); await p.waitForTimeout(1500); await snap('data'); await at(stop[3]); await p.waitForTimeout(600); await snap('closing'); await p.waitForTimeout(2600); await snap('together');
  const W = tall ? 230 : 480, H = Math.round(W * h / w), cols = tall ? 6 : 4;
  await sharp({ create: { width: cols * (W + 6), height: 2 * (H + 6) + (tall ? 0 : H + 6), channels: 3, background: '#f0f' } }).composite(await Promise.all(shots.map(async ([n, buf], i) => { fs.writeFileSync(`review/home/${size}-${n}.jpg`, buf); return { input: await sharp(buf).resize(W, H).toBuffer(), left: i % cols * (W + 6), top: Math.floor(i / cols) * (H + 6) }; }))).jpeg({ quality: 88 }).toFile(`review/home-${size}.jpg`);
})); await b.close();
