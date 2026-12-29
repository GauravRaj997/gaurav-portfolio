// node tools/record.mjs <port> <wide|tall> <name> : the real homepage, scrolled as a reader would, drawn live. Frames come from the browser with their own times.
import { chromium } from '@playwright/test'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
const [port, shape, name] = process.argv.slice(2), tall = shape === 'tall', [w, h] = tall ? [390, 844] : [1280, 800];
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] }), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: tall ? 2 : 1, isMobile: tall, hasTouch: tall }), p = await c.newPage();
await p.goto(`http://127.0.0.1:${port}/?probe`); await p.waitForFunction(() => window.probe, null, { timeout: 40000 }); await p.waitForTimeout(3200);
const dir = `.cache/film-${name}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir); const cdp = await c.newCDPSession(p), times = [];
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => { void cdp.send('Page.screencastFrameAck', { sessionId }); fs.writeFileSync(`${dir}/${String(times.length).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64')); times.push(metadata.timestamp); });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 86, maxWidth: w * (tall ? 2 : 1), maxHeight: h * (tall ? 2 : 1) });
const go = (win, ms) => p.evaluate(([x, t]) => new Promise((done) => { const c = document.querySelector('#stage'), from = scrollY, to = c.offsetTop + x * document.querySelector('.pin').offsetHeight, s = performance.now(); const f = (n) => { const k = Math.min(1, Math.max(0, (n - s) / t)); scrollTo({ top: from + (to - from) * k * k * (3 - 2 * k), behavior: 'instant' }); if (k < 1) requestAnimationFrame(f); else done(); }; requestAnimationFrame(f); }), [win, ms]);
const [apart, product] = tall ? [.8, 1.72] : [.92, 1.98];
await p.waitForTimeout(500); await go(apart, 1300); await p.waitForTimeout(700); await go(product, 1500); await p.waitForTimeout(4600);
await p.click('.step[data-field=kills] [data-by="1"]'); await p.waitForTimeout(1800); await p.click('.save'); await p.waitForTimeout(5200); await go(product, 900); await p.waitForTimeout(1100); await go(0, 2200); await p.waitForTimeout(1500);
await cdp.send('Page.stopScreencast'); await b.close();
fs.writeFileSync(`${dir}/list.txt`, times.map((t, i) => `file '${String(i).padStart(5, '0')}.jpg'\nduration ${Math.max(.001, (times[i + 1] ?? t + .05) - t).toFixed(5)}`).join('\n'));
fs.mkdirSync('src/prototype/media', { recursive: true }); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${dir}/list.txt`, '-vf', `fps=60,scale=${tall ? 780 : 1280}:-2:out_range=tv,format=yuv420p`, '-c:v', 'libx264', '-crf', '23', '-preset', 'veryfast', '-movflags', '+faststart', `src/prototype/media/${name}.mp4`]);
const span = times.at(-1) - times[0]; console.log(name, `${times.length} frames in ${span.toFixed(1)} s`); fs.rmSync(dir, { recursive: true, force: true });
