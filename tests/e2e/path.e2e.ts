import type { Page } from '@playwright/test';
import { expect, test } from './page';

// Somebody may stop scrolling anywhere, so every place along the opening has to be a picture that was meant. This stops all along the way
// and measures it: no word half shown, none under a bolt or a plate, none on another word, none cut off by the window.
type Point = readonly [number, number];
interface Probe { object: { state: { screws: number; wake: number }; project(part: string, x: number, y: number, z?: number): Point }; state(): { shown: number; target: number } }
const faults = (page: Page) => page.evaluate(() => {
      const { object: o } = (window as unknown as { probe: Probe }).probe, out: string[] = [], { state } = o;
  const clipOf = (e: Element) => { const m = /inset\((.*?)\)/.exec(getComputedStyle(e).clipPath)?.[1]?.split(' ') ?? []; return m[1]?.endsWith('%') ? parseFloat(m[1]) / 100 : 0; };
  const words: { t: string; r: DOMRect; b: Element }[] = [];
  for (const block of document.querySelectorAll('.hero h1, .hero .who, .layers h2, .layers li, .panel')) {
    let op = 1, cut = 0; for (let e: Element | null = block; e && !e.matches('.pin'); e = e.parentElement) { op *= Number(getComputedStyle(e).opacity); cut = Math.max(cut, clipOf(e)); }
    if (op < .06 || cut > .97) continue;
    if (op < .9 || cut > .06) out.push(`half shown ${(op * (1 - cut)).toFixed(2)}: ${(block.textContent ?? '').trim().slice(0, 18)}`);
    const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT); for (let n = walk.nextNode(); n; n = walk.nextNode()) for (const m of (n.textContent ?? '').matchAll(/\S+/g)) { const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); const q = g.getBoundingClientRect(); if (q.width > 2 && q.height > 2) words.push({ t: m[0], r: q, b: block }); }
  }
  // The captive screws, from the raised head to the tip, and the posts on the last plate: a line with a width.
  const B = [[-.83, .943], [-.817, -.938], [.838, -.947], [.846, .941]], hits = new Set<string>(), up = state.screws * .13;
  if (state.wake < .5) for (const [part, from, to] of [['face', up, up - .165], ['base', .5, 0]] as const) for (const [x = 0, y = 0] of B) { const a = o.project(part, x, y, from), z = o.project(part, x, y, to), e = o.project(part, x + .1, y, from), wide = Math.hypot(e[0] - a[0], e[1] - a[1]) + 3;
    for (let i = 0; i <= 24; i++) { const px = a[0] + (z[0] - a[0]) * i / 24, py = a[1] + (z[1] - a[1]) * i / 24; for (const q of words) if (px > q.r.left - wide && px < q.r.right + wide && py > q.r.top + 3 - wide * .6 && py < q.r.bottom - 3 + wide * .6) hits.add(`${part} screw on "${q.t}"`); } }
  // The finished frame and the words beside it.
  if (state.wake === 1) { const c = [[-1.36, 1.445], [1.36, -1.72]].map(([x = 0, y = 0]) => o.project('face', x, y, 0)), [l, t] = c[0] ?? [0, 0], [r, b] = c[1] ?? [0, 0]; for (const q of words) if (q.b.matches('.panel') && q.r.right > l + 1 && q.r.left < r - 1 && q.r.bottom > t + 1 && q.r.top < b - 1) hits.add(`frame on "${q.t}"`); }
  const G = [[1.2, .62], [1.2, .96], [.86, 1.3], [-.86, 1.3], [-1.2, .96], [-1.2, -.96], [-.86, -1.3], [.86, -1.3], [1.2, -.96], [1.2, .2], [-.02, .2], [-.02, -.16], [.54, -.72], [-.44, -.72], [-.6, -.56], [-.6, .56], [-.44, .72], [.5, .72], [.6, .62]];
  for (const part of ['face', 'logic', 'data', 'base']) { const poly = G.map(([x = 0, y = 0]) => o.project(part, x, y, 0)); const inside = (x: number, y: number) => { let odd = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[i] ?? [0, 0], [bx, by] = poly[j] ?? [0, 0]; if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) odd = !odd; } return odd; };
    for (const q of words) if (!q.b.matches('.panel') || state.wake < .5) for (const [fx = 0, fy = 0] of [[.05, .5], [.5, .5], [.95, .5], [.5, .15], [.5, .85]]) if (inside(q.r.left + q.r.width * fx, q.r.top + q.r.height * fy)) hits.add(`${part} plate behind "${q.t}"`); }
  for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) { const a = words[i], z = words[j]; if (a && z && a.b !== z.b && Math.min(a.r.right, z.r.right) - Math.max(a.r.left, z.r.left) > 2 && Math.min(a.r.bottom, z.r.bottom) - Math.max(a.r.top, z.r.top) > 5) hits.add(`"${a.t}" over "${z.t}"`); }
  for (const q of words) if (q.r.left < 0 || q.r.right > innerWidth + 1) hits.add(`"${q.t}" cut by the window`);
  return [...out, ...hits];
});

const STEP = .08;
for (const [width, height] of [[1440, 900], [1024, 768], [768, 1024], [390, 844], [320, 568]] as const) test(`${String(width)} by ${String(height)}: every stop is a composition`, async ({ browser }) => {
  test.setTimeout(150_000);
  const phone = width < 900 && height > width, context = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone }), page = await context.newPage(), wrong: string[] = [];
  await page.goto('/?probe'); await page.waitForFunction(() => document.documentElement.classList.contains('gl')); await page.waitForTimeout(2600); // the first light has passed
  const seen = new Set<string>();
  for (let at = 0; at <= 4.5; at += STEP) {
    await page.evaluate((v) => { scrollTo(0, v * innerHeight); }, at);
    await page.waitForFunction(() => { const s = (window as unknown as { probe: Probe }).probe.state(), { wake } = (window as unknown as { probe: Probe }).probe.object.state; return Math.abs(s.shown - s.target) < .002 && (wake === 0 || wake === 1); }); // a stop, not the machine in the middle of its work
    await page.waitForTimeout(700);
    for (const name of await page.evaluate(() => ['.hero', '.layers', '.p-product', '.p-logic', '.p-data', '.p-together'].filter((s) => { const e = document.querySelector(s); return e && !e.classList.contains('gone') && getComputedStyle(e).getPropertyValue('--on').trim() !== '0'; }))) seen.add(name);
    const found = await faults(page); if (found.length) wrong.push(`${at.toFixed(2)} windows: ${found.slice(0, 4).join('; ')}`);
  }
  expect(wrong).toEqual([]); expect([...seen].sort()).toEqual(['.hero', '.layers', '.p-data', '.p-logic', '.p-product', '.p-together']); // no fault is no use if nothing was there await context.close();
});
