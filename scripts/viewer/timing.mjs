// node scripts/viewer/timing.mjs [port] : "Open the G", timed in the page itself without a recording: first visit, second time, and the way back.
import { chromium } from '@playwright/test';
const port = process.argv[2] ?? '4936', b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] });
await Promise.all([['desktop', 1440, 900], ['phone', 390, 844]].map(async ([name, w, h]) => {
  const p = await b.newPage({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 500, deviceScaleFactor: w < 500 ? 2 : 1 }); await p.goto(`http://127.0.0.1:${port}/?probe`); await p.waitForFunction(() => window.probe); await p.waitForTimeout(3000);
  const run = () => p.evaluate(() => new Promise((done) => {
    const start = performance.now(), at = {}, mark = (k, ok) => { if (ok && !(k in at)) at[k] = +((performance.now() - start) / 1000).toFixed(2); }, y = scrollY; document.querySelector('.open-up').click();
    const f = () => { const { shown } = window.probe.state(), { wake } = window.probe.object.state; mark('moves', scrollY !== y); mark('apart', shown > .97); mark('names', !document.querySelector('.layers li').classList.contains('gone') && getComputedStyle(document.querySelector('.layers li')).getPropertyValue('--on') > .95); mark('machine starts', wake > 0); mark('frame shut', wake > .8); mark('ready to use', wake === 1 && !document.querySelector('.entry').classList.contains('gone')); if (at['ready to use']) done(at); else requestAnimationFrame(f); }; requestAnimationFrame(f);
  }));
  console.log(name, 'first', JSON.stringify(await run())); await p.waitForTimeout(1200);
  const back = await p.evaluate(() => new Promise((done) => { const s = performance.now(); let from = 0; scrollTo({ top: 0, behavior: 'instant' }); const f = () => { const { wake } = window.probe.object.state; if (wake < 1 && !from) from = performance.now(); if (wake === 0) done([+((from - s) / 1000).toFixed(2), +((performance.now() - s) / 1000).toFixed(2)]); else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
  console.log(name, 'back (jump to the top)', back.join(' to ')); await p.waitForTimeout(1500); console.log(name, 'again', JSON.stringify(await run()));
})); await b.close();
