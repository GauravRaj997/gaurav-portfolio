// node tools/sheet.mjs <concept> <wide|tall> [m,m,...|all] [name] : the transformation at given moments, on one sheet and as single frames.
import { chromium } from '@playwright/test'; import sharp from 'sharp'; import fs from 'node:fs';
const [concept = 'chassis', shape = 'wide', list = 'all', name = `${concept}-${shape}`] = process.argv.slice(2), tall = shape === 'tall';
const ms = list === 'all' ? Array.from({ length: 21 }, (_, i) => i * .05) : list.split(',').map(Number);
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] }), p = await b.newPage({ viewport: tall ? { width: 390, height: 1000 } : { width: 1440, height: 1100 } });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text().slice(0, 200)));
await p.goto(`http://127.0.0.1:4936/prototype/g-transformation?concept=${concept}&shape=${shape}`); await p.waitForFunction(() => document.documentElement.classList.contains('ready'), null, { timeout: 40000 }); await p.waitForTimeout(700);
fs.mkdirSync(`out/${name}`, { recursive: true }); const shots = [];
for (const m of ms) { await p.evaluate((x) => { window.viewer.m(x); }, m); await p.waitForTimeout(m >= 1 ? 700 : 60); const f = `out/${name}/${String(Math.round(m * 1000)).padStart(4, '0')}.jpg`; await p.locator('.v-room').screenshot({ path: f, type: 'jpeg', quality: 92 }); shots.push(f); }
const meta = await sharp(shots[0]).metadata(), cols = tall ? 7 : 4, w = tall ? 250 : 450, h = Math.round(w * meta.height / meta.width);
await sharp({ create: { width: cols * (w + 6), height: Math.ceil(shots.length / cols) * (h + 6), channels: 3, background: '#f0f' } }).composite(await Promise.all(shots.map(async (f, i) => ({ input: await sharp(f).resize(w, h).toBuffer(), left: i % cols * (w + 6), top: Math.floor(i / cols) * (h + 6) })))).jpeg({ quality: 88 }).toFile(`out/${name}.jpg`);
console.log(name, shots.length, await p.evaluate(() => window.viewer.object().cost())); await b.close();
