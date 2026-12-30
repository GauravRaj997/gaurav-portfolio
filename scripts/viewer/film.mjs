// node scripts/viewer/film.mjs <port> <wide|tall> <folder> <scene>[,scene] : the same visit on any version of the site, filmed live, so two versions can be played side by side.
// A step that a version does not have is left out, and the clock still runs, so both films stay together.
import { chromium } from '@playwright/test'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
const [port, shape, out, names] = process.argv.slice(2), tall = shape === 'tall', [w, h] = tall ? [390, 844] : [1280, 800]; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--hide-scrollbars'] });
const tools = (p) => {
  const t0 = Date.now(), T = {};
  /** Waits until so many seconds after the start. */
  T.at = (s) => p.waitForTimeout(Math.max(0, t0 + s * 1000 - Date.now()));
  T.click = (s) => p.evaluate((q) => { const e = [...document.querySelectorAll(q)].find((x) => x.checkVisibility()); e?.click(); return Boolean(e); }, s);
  T.glide = (to, ms, off = .1) => p.evaluate(([to, t, off]) => new Promise((done) => { const e = typeof to === 'string' ? document.querySelector(to) : null; if (typeof to === 'string' && !e) { setTimeout(done, t); return; } const from = scrollY, s = performance.now(), end = () => (e ? e.getBoundingClientRect().top + scrollY - innerHeight * off : to < 0 ? document.documentElement.scrollHeight - innerHeight : to); const f = (n) => { const k = Math.min(1, Math.max(0, (n - s) / t)); scrollTo({ top: from + (end() - from) * k * k * (3 - 2 * k), behavior: 'instant' }); if (k < 1) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); }), [to, ms, off]);
  T.keys = async (s, key, n) => { const e = p.locator(s).first(); if (!await e.count()) return; await e.evaluate((x) => { x.focus({ preventScroll: true }); }); for (let i = 0; i < n; i++) { await p.keyboard.press(key); await p.waitForTimeout(90); } };
  T.slide = (s, v) => p.evaluate(([s, v]) => { const e = document.querySelector(s); if (e) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } }, [s, v]);
  return T;
};
const SCENES = {
  home: ['/', async (t) => { await t.at(1.5); await t.glide(-1, 24000); await t.at(27); }],
  machine: ['/', async (t) => { await t.at(3); await t.click('.open-up'); await t.at(9.5); await t.click('.step[data-field=kills] [data-by="1"]'); await t.at(11); await t.click('.save'); await t.at(16.5); }],
  igri: ['/work/igri', async (t) => { await t.at(2.5); await t.click('.step[data-field=kills] [data-by="1"]'); await t.at(4); await t.click('.save'); await t.at(8); await t.glide('.swap', 2600, tall ? .1 : .2); await t.at(11.5); await t.click('[data-way=single]'); await t.at(15.5); await t.click('[data-way=step]'); await t.at(20); }],
  'winter-arc': ['/work/winter-arc', async (t) => { await t.at(4.5); await t.keys('.puck[data-name=leaveHomeTime]', 'ArrowRight', 5); await t.at(7); await t.keys('.puck[data-name=leaveHomeTime]', 'PageUp', 9); await t.at(9.5); await t.glide('.shelf, .phones', 3000, .02); await t.at(14.5); await t.glide('.midnight-tell', 1800, .2); await t.at(18); }],
  gategard: ['/work/gategard', async (t) => { await t.at(3.5); await t.click('.ask input[value=person]'); await t.at(7.5); await t.slide('#camera-sure', 41); await t.at(10.5); await t.click('.ask input[value=backpack]'); await t.at(13.5); await t.glide('.rules', 1500, tall ? .05 : .3); await t.at(17); }],
  medread: ['/work/medread', async (t) => { await t.at(2); await t.glide('.sheet', 2000, .1); await t.at(6); await t.click('.copy li:nth-child(2) button, .copy li:nth-child(2)'); await t.at(8.5); await t.slide('#conf', 62); await t.at(11); await t.glide('.checking', 3000, .05); await t.at(14.5); await t.click('.checks input[value=smudged], .checks label:nth-of-type(2) input'); await t.at(18); }],
  about: ['/about', async (t) => { await t.at(3); await t.glide('.simple', 2200, .05); await t.at(7.5); await t.glide('.rule', 3000, .05); await t.at(12); await t.glide('.again', 2000, .05); await t.at(15); await t.click('.selector button:first-child'); await t.at(16.2); await t.click('.selector button:last-child'); await t.at(17.4); await t.click('.proofs figure:not([hidden]) :is(a, button)'); await t.at(20); }],
  contact: ['/contact', async (t) => { await t.at(2.5); await t.glide(-1, 3000); await t.at(8); }],
  pictures: ['/work/gategard', async (t, p) => { await t.at(.5); await t.glide('.the-problem .picture', 2200, .15); await t.at(4); if (Number(port) !== 4371) await t.click('.the-problem .picture a'); await t.at(6.5); await t.click('.viewer-size'); await t.at(9); await p.keyboard.press('Escape'); await t.at(10); await t.glide('.across .picture', 2200, .15); await t.at(14); }],
};
for (const name of (names ?? Object.keys(SCENES).join(',')).split(',')) {
  const [path, go] = SCENES[name], c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: tall ? 2 : 1, isMobile: tall, hasTouch: tall }), p = await c.newPage(), cdp = await c.newCDPSession(p), times = [], file = `${out}/${name}-${shape}.mp4`, dir = `${file}.frames`;
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => { void cdp.send('Page.screencastFrameAck', { sessionId }); fs.writeFileSync(`${dir}/${String(times.length).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64')); times.push(metadata.timestamp); });
  await p.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: 'domcontentloaded' }); const s = tall ? 1.5 : 1; await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 82, maxWidth: w * s, maxHeight: h * s });
  const began = Date.now() / 1000, t = tools(p); await go(t, p); const ended = Date.now() / 1000; await cdp.send('Page.stopScreencast'); await c.close();
  // The film lasts as long as the visit, also where the picture stood still.
  if (times[0] > began) times[0] = began;
  fs.writeFileSync(`${dir}/list.txt`, `${times.map((x, i) => `file '${String(i).padStart(5, '0')}.jpg'\nduration ${Math.max(.001, (times[i + 1] ?? Math.max(ended, x + .05)) - x).toFixed(5)}`).join('\n')}\nfile '${String(times.length - 1).padStart(5, '0')}.jpg'\n`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-vf', `fps=${name === 'machine' ? 60 : 30},scale=${tall ? 480 : 1280}:-2:out_range=tv,format=yuv420p`, '-c:v', 'libx264', '-crf', '25', '-preset', 'veryfast', '-movflags', '+faststart', file]);
  console.log(file, `${times.length} frames, ${(ended - began).toFixed(1)} s, ${(fs.statSync(file).size / 1e6).toFixed(1)} MB`); fs.rmSync(dir, { recursive: true, force: true });
}
await b.close();
