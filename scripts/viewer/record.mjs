// node scripts/viewer/record.mjs <port> <wide|tall> <out.mp4> [open|page|about] : the real site, filmed live. Frames come from the browser with their own times.
import { chromium } from '@playwright/test'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
const [port, shape, out, what = 'open'] = process.argv.slice(2), tall = shape === 'tall', [w, h] = tall ? [390, 844] : [1280, 800];
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--hide-scrollbars'] }), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: tall ? 2 : 1, isMobile: tall, hasTouch: tall }), p = await c.newPage(), cdp = await c.newCDPSession(p), times = [], dir = `${out}.frames`;
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => { void cdp.send('Page.screencastFrameAck', { sessionId }); fs.writeFileSync(`${dir}/${String(times.length).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64')); times.push(metadata.timestamp); });
const start = () => cdp.send('Page.startScreencast', { format: 'jpeg', quality: 84, maxWidth: w * (tall ? 2 : 1), maxHeight: h * (tall ? 2 : 1) }), pause = (ms) => p.waitForTimeout(ms);
const glide = (to, ms) => p.evaluate(([y, t]) => new Promise((done) => { const from = scrollY, s = performance.now(), end = y < 0 ? document.documentElement.scrollHeight - innerHeight : y; const f = (n) => { const k = Math.min(1, Math.max(0, (n - s) / t)); scrollTo({ top: from + (end - from) * k * k * (3 - 2 * k), behavior: 'instant' }); if (k < 1) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); }), [to, ms]);
if (what === 'open') {
  await start(); await p.goto(`http://127.0.0.1:${port}/?probe`); await p.waitForFunction(() => window.probe, null, { timeout: 40000 }); await pause(2600);
  await p.click('.open-up'); await p.waitForFunction(() => window.probe.object.state.wake >= 1, null, { timeout: 20000 }); await pause(1500);
  await p.click('.step[data-field=kills] [data-by="1"]'); await pause(1800); await p.click('.save'); await pause(4800);
  await glide(await p.evaluate((k) => document.querySelector('#stage').offsetTop + k * document.querySelector('.pin').offsetHeight, tall ? .8 : .92), 1500); await pause(1500); await glide(0, 900); await pause(1300);
} else {
  await p.goto(`http://127.0.0.1:${port}/${what === 'about' ? 'about' : ''}`); await pause(2500); await start(); await pause(800);
  if (what === 'about') { await glide(await p.evaluate(() => document.querySelector('.again').getBoundingClientRect().top + scrollY - 20), 7000); await pause(500); for (const n of ['V1', 'V2', 'V3', 'V3.1', 'V3.2', 'V3.3', 'V3.4']) { await p.getByRole('button', { name: n, exact: true }).click(); await pause(700); } await p.getByRole('button', { name: 'Enlarge V3.4' }).click(); await pause(1300); await p.keyboard.press('Escape'); await pause(500); await glide(-1, 4000); }
  else await glide(-1, 26000);
  await pause(1500);
}
await cdp.send('Page.stopScreencast'); await b.close();
fs.writeFileSync(`${dir}/list.txt`, times.map((t, i) => `file '${String(i).padStart(5, '0')}.jpg'\nduration ${Math.max(.001, (times[i + 1] ?? t + .05) - t).toFixed(5)}`).join('\n'));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-vf', `fps=${what === 'open' ? 60 : 30},scale=${tall ? 780 : 1280}:-2:out_range=tv,format=yuv420p`, '-c:v', 'libx264', '-crf', what === 'open' ? '23' : '27', '-preset', 'veryfast', '-movflags', '+faststart', out]);
console.log(out, `${times.length} frames in ${(times.at(-1) - times[0]).toFixed(1)} s, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB`); fs.rmSync(dir, { recursive: true, force: true });
