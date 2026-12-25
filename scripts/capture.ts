// Review tool: scrolls a page with real wheel or touch input, photographs it on the way, and puts the pictures on one sheet.
//   node scripts/capture.ts <base> <out> <route> <width>x<height> [--phone] [--steps n | --at a,b,c (window heights) | --from sel --shares 0,.1,...] [--video] [--still] [--engine webkit]
import { mkdirSync, readdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, firefox, webkit, type Page } from '@playwright/test';
import sharp from 'sharp';

const [base = '', out = '', route = '/', size = '1440x900', ...rest] = process.argv.slice(2);
const flag = (n: string) => rest.includes(`--${n}`), value = (n: string) => { const i = rest.indexOf(`--${n}`); return i < 0 ? undefined : rest[i + 1]; };
const [width = 1440, height = 900] = size.split('x').map(Number), phone = flag('phone'), engine = value('engine') ?? 'chrome';
mkdirSync(out, { recursive: true });

const browser = engine === 'webkit' ? await webkit.launch() : engine === 'firefox' ? await firefox.launch() : await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--hide-scrollbars'] });
const context = await browser.newContext({
  viewport: { width, height }, deviceScaleFactor: Number(value('dpr') ?? 1), hasTouch: phone, ...(engine === 'firefox' ? {} : { isMobile: phone }), reducedMotion: flag('still') ? 'reduce' : 'no-preference',
  ...(flag('video') ? { recordVideo: { dir: out, size: { width, height } } } : {}),
});
const page = await context.newPage(), problems: string[] = [];
page.on('pageerror', (e) => problems.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
const name = value('name') ?? `${route.replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'home'}-${width}${flag('still') ? '-still' : ''}${engine === 'chrome' ? '' : `-${engine}`}`;

/** One wheel notch or one short swipe at a time, as a hand does it. */
async function scrollTo(p: Page, y: number, pace = 100) {
  if (phone && engine === 'chrome') {
    const cdp = await context.newCDPSession(p);
    for (let i = 0; i < 90; i++) {
      const d = y - await p.evaluate(() => scrollY); if (Math.abs(d) < 6) break;
      const step = Math.sign(d) * Math.min(Math.abs(d), height * .4);
      await cdp.send('Input.synthesizeScrollGesture', { x: width / 2, y: height * .6, yDistance: -step, speed: 1600, preventFling: true });
    }
    await cdp.detach();
  } else {
    await p.mouse.move(width / 2, height * .55);
    for (let i = 0; i < 400; i++) {
      const d = y - await p.evaluate(() => scrollY); if (Math.abs(d) < 6) break;
      await p.mouse.wheel(0, Math.sign(d) * Math.min(Math.abs(d), pace)); await p.waitForTimeout(16);
      if (i % 12 === 11) await p.waitForTimeout(120);
    }
  }
}

await page.goto(base + route);
await page.waitForTimeout(Number(value('settle') ?? 4500));
const total = await page.evaluate(() => document.documentElement.scrollHeight);
let stops: number[];
const from = value('from');
if (from) {
  const box = await page.locator(from).first().evaluate((e) => ({ top: e.getBoundingClientRect().top + scrollY, h: (e as HTMLElement).offsetHeight }));
  stops = (value('shares') ?? '0,.1,.25,.4,.5,.6,.75,.9,1').split(',').map((s) => box.top + Number(s) * (box.h - height));
} else if (value('at')) stops = (value('at') ?? '').split(',').map((v) => Number(v) * height);
else { const n = Number(value('steps') ?? Math.ceil(total / height)); stops = Array.from({ length: n }, (_, i) => i * (total - height) / Math.max(1, n - 1)); }

const shots: Buffer[] = [];
for (const [i, y] of stops.entries()) {
  await scrollTo(page, Math.max(0, Math.min(y, total - height)));
  await page.waitForTimeout(Number(value('pause') ?? 700));
  const file = join(out, `${name}-${String(i).padStart(2, '0')}.jpg`);
  shots.push(await page.screenshot({ path: file, type: 'jpeg', quality: 82 }));
}
await context.close(); await browser.close();
if (flag('video')) { const v = readdirSync(out).find((f) => f.endsWith('.webm') && !f.startsWith(name) && /^(page@)?[\da-f]{16,}/.test(f)); if (v) renameSync(join(out, v), join(out, `${name}.webm`)); }

const columns = Number(value('columns') ?? (phone ? 6 : 3)), w = Number(value('tile') ?? (phone ? 260 : 620)), h = Math.round(w * height / width), rows = Math.ceil(shots.length / columns);
const tiles = await Promise.all(shots.map(async (s, i) => ({ input: await sharp(s).resize(w, h).toBuffer(), left: (i % columns) * (w + 8), top: Math.floor(i / columns) * (h + 8) })));
await sharp({ create: { width: columns * (w + 8) - 8, height: rows * (h + 8) - 8, channels: 3, background: '#777' } }).composite(tiles).jpeg({ quality: 80 }).toFile(join(out, `${name}-sheet.jpg`));
console.log(JSON.stringify({ name, total, windows: +(total / height).toFixed(1), shots: shots.length, problems }));
