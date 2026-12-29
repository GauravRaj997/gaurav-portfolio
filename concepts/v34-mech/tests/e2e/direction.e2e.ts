import { DESKTOP, expect, open, PHONE, test } from './page';

// What V3.2 set: the opening's order, one line from what is read to what it became, things that lie over a section's edge, and a shorter phone page.
const box = (page: import('@playwright/test').Page, selector: string) => page.locator(selector).first().evaluate((e) => { const { left, top, right, bottom, width, height } = e.getBoundingClientRect(); return { left, top, right, bottom, width, height }; });
const settled = async (page: import('@playwright/test').Page, path = '/') => { await open(page, path); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1900); };

for (const [width, height] of [[320, 568], [360, 640], [375, 667], [390, 844], [430, 932], [768, 1024], [820, 1180], [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [2560, 1080], [568, 320], [667, 375], [844, 390], [932, 430]] as const) test(`${String(width)}x${String(height)}: the opening says who, what and where to go, all on the first screen`, async ({ page }) => {
  await page.setViewportSize({ width, height }); await settled(page);
  const name = await box(page, '.hero h1'), role = await box(page, '.hero .role'), pitch = await box(page, '.hero .pitch'), acts = await box(page, '.hero .who .acts');
  expect(name.left).toBeGreaterThanOrEqual(0); expect(name.right).toBeLessThanOrEqual(width); expect(name.bottom).toBeLessThanOrEqual(role.top); expect(role.bottom).toBeLessThanOrEqual(pitch.top + 1); expect(pitch.bottom).toBeLessThanOrEqual(acts.top + 1); expect(acts.bottom).toBeLessThanOrEqual(height);
  const [big = 0, middle = 0, small = 0] = await page.evaluate(() => ['.hero h1', '.hero .role', '.hero .pitch'].map((s) => { const e = document.querySelector(s); return e ? parseFloat(getComputedStyle(e).fontSize) : 0; }));
  const low = height < 560; // a phone on its side: everything is closer together
  expect(big / middle).toBeGreaterThan(1.6); expect(middle / small).toBeGreaterThan(low ? 1.15 : 1.3); expect(small).toBeGreaterThanOrEqual(low ? 15 : 16);
  expect(await page.locator('.hero .role').evaluate((e) => e.getClientRects().length && e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).fontSize))).toBeLessThan(1.6); // one line
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test.describe('desktop', () => {
  test.use(DESKTOP);
  test('MedRead: the line under the glass, its row and the thread between them are the same one', async ({ page }) => {
    await settled(page); await page.locator('.sheet').scrollIntoViewIfNeeded(); await page.locator('.copy').evaluate((e) => { scrollTo(0, e.getBoundingClientRect().top + scrollY - 200); });
    for (const i of [2, 0, 1]) {
      await page.locator('.copy li').nth(i).click(); await expect(page.locator('.paper .line').nth(i)).toHaveClass(/now/); await expect(page.locator('.copy li').nth(i)).toHaveClass(/now/); await expect(page.locator('.paper .line.now')).toHaveCount(1);
      await expect.poll(() => page.evaluate((i) => {
        const wire = document.querySelector<SVGPathElement>('.trace path'), row = document.querySelectorAll('.copy li')[i]?.getBoundingClientRect(), line = document.querySelectorAll('.paper .line')[i]?.getBoundingClientRect(), from = wire?.ownerSVGElement?.getBoundingClientRect(); if (!wire || !row || !line || !from) return 'missing';
        const a = wire.getPointAtLength(0), z = wire.getPointAtLength(wire.getTotalLength()), y0 = a.y + from.top, y1 = z.y + from.top; return y0 > line.top && y0 < line.bottom && y1 > row.top && y1 < row.bottom ? 'joined' : `${String(Math.round(y0 - line.top))} ${String(Math.round(y1 - row.top))}`;
      }, i)).toBe('joined');
    }
  });
  for (const [width, height] of [[1200, 640], [1280, 720], [1440, 900], [1536, 730], [1680, 939], [1728, 1000], [1920, 953], [1920, 1080], [2560, 1080]] as const) test(`${String(width)}x${String(height)}: the dial and the sheet lie over the edge of the next section, and over none of its words`, async ({ page }) => {
    await page.setViewportSize({ width, height }); await settled(page);
    for (const [thing, next, words] of [['.arc .dial', '#gategard', '#gategard h2'], ['.med .sheet', '#building', '#building h2']] as const) {
      await page.locator(thing).evaluate((e) => { scrollTo(0, e.getBoundingClientRect().top + scrollY); }); await page.waitForTimeout(1700); // the sheet slides in
      const a = await box(page, thing), b = await box(page, next), c = await box(page, words); expect(a.bottom, thing).toBeGreaterThan(b.top + 15); expect(a.bottom, thing).toBeLessThan(c.top);
    }
    const sheet = await box(page, '.med .sheet'), sign = await box(page, '.med .paper .sign'), copy = await box(page, '.med .copy'); expect(sign.bottom).toBeLessThan(sheet.bottom); expect(copy.left).toBeGreaterThan(sheet.left + sheet.width * .95);
  });
  test('MedRead: the thread still joins the two after the window and the verdict change', async ({ page }) => {
    const joined = () => page.evaluate(() => {
      const wire = document.querySelector<SVGPathElement>('.trace path'), row = document.querySelector('.copy li.now')?.getBoundingClientRect(), card = document.querySelector('.copy')?.getBoundingClientRect(), from = wire?.ownerSVGElement?.getBoundingClientRect(); if (!wire || !row || !card || !from) return false;
      const z = wire.getPointAtLength(wire.getTotalLength()), y = z.y + from.top; return Math.abs(z.x + from.left - card.left) < 4 && y > row.top && y < row.bottom && Math.abs(y - row.top - 27) < 3;
    });
    for (const path of ['/#medread', '/work/medread']) {
      await page.setViewportSize({ width: 1440, height: 900 }); await settled(page, path); await page.locator('.copy li').nth(1).click(); await page.waitForTimeout(900); await expect.poll(joined).toBe(true);
      await page.setViewportSize({ width: 1840, height: 900 }); await page.waitForTimeout(400); await expect.poll(joined).toBe(true);
      await page.locator('#conf').evaluate((e: HTMLInputElement) => { e.value = '60'; e.dispatchEvent(new Event('input', { bubbles: true })); }); await expect(page.locator('.copy')).toHaveAttribute('data-state', 'held'); await expect.poll(joined).toBe(true);
    }
  });
  test('a second save that is refused while the first is on its way keeps its reason in view', async ({ page }) => {
    await open(page, '/?probe'); await expect(page.locator('html')).toHaveClass(/\bgl\b/, { timeout: 20_000 }); await page.evaluate(() => { scrollTo(0, innerHeight * 2); }); await expect(page.locator('.behind')).toHaveClass(/ready/);
    await page.evaluate(() => { const press = (name: string) => { const b = [...document.querySelectorAll<HTMLButtonElement>('.entry button')].find((e) => (e.ariaLabel ?? e.textContent.trim()) === name); if (!b) throw new Error(name); b.click(); }; press('More kills'); press('Save'); press('One place higher'); press('Save'); }); // faster than any hand
    await expect(page.locator('.entry-state')).toHaveText('Refused'); await page.waitForTimeout(3500);
    await expect(page.locator('.entry-state')).toHaveText('Refused'); await expect(page.locator('.why')).toBeInViewport({ ratio: 1 }); await expect(page.locator('.p-logic')).not.toHaveClass(/gone/);
  });
});
test.describe('phone', () => {
  test.use(PHONE);
  test('the page is shorter than it was, and no project asks for more than two screens', async ({ page }) => {
    await settled(page); expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(12_849); // V3 was that long, V3.1 13,441
    for (const project of ['#winter-arc', '#gategard', '#medread']) expect((await box(page, project)).height).toBeLessThan(844 * 2);
  });
});
test('the four crossed-out rules: each has its drawing, its reason and its project', async ({ page }) => {
  await settled(page); const rows = page.locator('.crossed li'); await expect(rows).toHaveCount(4);
  for (const row of await rows.all()) { await expect(row.locator('svg[role=img]')).toHaveAttribute('aria-label', /.{30,}/); await expect(row.locator('.because')).not.toBeEmpty(); await expect(row.getByRole('link')).toHaveAttribute('href', /^\/work\//); }
});
test('while the page wakes up only the first scene is there', async ({ page }) => {
  // Looked at on every frame from the first one, by the page itself.
  await page.addInitScript(() => { const seen = new Set<string>(); Object.assign(window, { seen }); const look = () => { if (document.querySelector('html.js')) for (const s of ['.layers h2', '.p-product', '.p-logic', '.p-data', '.p-together']) { const e = document.querySelector(s); if (e && Number(getComputedStyle(e).getPropertyValue('--on')) > .02) seen.add(s); } requestAnimationFrame(look); }; look(); });
  await open(page); await page.waitForTimeout(1500); expect(await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen])).toEqual([]);
});
test('in high contrast the drawings are drawn in the system colours', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'dark' }); await open(page);
  for (const part of ['.sketch .d', '.sketch .c']) expect(await page.locator(part).first().evaluate((e) => getComputedStyle(e).stroke)).toBe('rgb(255, 255, 255)');
});
test.describe('text at twice its size', () => {
  for (const [width, height] of [[390, 844], [320, 568], [1280, 800]] as const) test(`${String(width)}: nothing runs off any page`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => { new MutationObserver((_, o) => { const root = document.querySelector('html'); if (root) { root.style.fontSize = '32px'; o.disconnect(); } }).observe(document, { childList: true }); });
    for (const path of ['/', '/about', '/contact', '/work/igri', '/work/winter-arc', '/work/gategard', '/work/medread']) {
      await open(page, path); await expect(page.locator('html')).toHaveClass(/\blarge\b/);
      expect(await page.evaluate(() => { const w = document.documentElement.clientWidth, out = [...document.querySelectorAll('main :is(h1, h2, h3, p, a, li, button, td, th, dt, dd, label), footer :is(a, h2)')].filter((e) => { const q = e.getBoundingClientRect(); return q.width > 1 && q.right > w + 2 && !e.closest('[aria-hidden], .vh, .phones') /* a rail that scrolls sideways */; }).map((e) => e.textContent.trim().slice(0, 40)); return { sideways: document.documentElement.scrollWidth - w, out }; }), path).toEqual({ sideways: 0, out: [] });
    }
  });
});
test('a phone without WebGL gets GateGard drawn across the whole window', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return kind.startsWith('webgl') ? null : Reflect.apply(real, this, [kind, ...rest]) as never; } as typeof real; });
  for (const path of ['/', '/work/gategard']) {
    await open(page, path); await page.locator('.gate-tool').scrollIntoViewIfNeeded(); await expect(page.locator('.gate-tool')).toHaveClass(/drawn/, { timeout: 15_000 });
    for (const part of ['.camera', '.ask', '.rules']) expect((await box(page, `.gate-tool ${part}`)).width, `${path} ${part}`).toBeGreaterThan(330);
  }
});
test('on a phone held sideways the board stays beside the form, and a refusal is read there', async ({ page }) => {
  for (const [width, height] of [[844, 390], [667, 375], [568, 320]] as const) {
    await page.setViewportSize({ width, height }); await open(page); await page.waitForTimeout(800);
    await page.locator('.entry').evaluate((e) => { scrollTo(0, e.getBoundingClientRect().top + scrollY - 20); }); await page.waitForTimeout(300);
    const board = await box(page, '.behind'), form = await box(page, '.entry'); expect(form.left).toBeGreaterThan(board.right); expect(form.right).toBeLessThanOrEqual(width); expect(board.top).toBeLessThan(form.bottom); expect(board.bottom).toBeGreaterThan(form.top);
    await page.getByRole('button', { name: 'One place higher' }).click(); await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.locator('.entry-state')).toHaveText('Refused'); await expect(page.locator('.entry .why')).toBeInViewport({ ratio: 1 });
  }
});
for (const [width, height] of [[900, 700], [960, 640], [1024, 768], [1179, 800]] as const) test(`${String(width)}: every time of the day plan stands in its column`, async ({ page }) => {
  await page.setViewportSize({ width, height }); await open(page);
  expect(await page.locator('.plan li').evaluateAll((all) => { const rights = all.map((li) => Math.round(li.querySelector('time')?.getBoundingClientRect().right ?? 0)); return Math.max(...rights) - Math.min(...rights); })).toBeLessThan(2);
});
test('the letter that ends the page is whole, and beside the words', async ({ page }) => {
  for (const [width, height] of [[1024, 768], [1440, 900], [1920, 1080]] as const) {
    await page.setViewportSize({ width, height }); await open(page); await page.waitForTimeout(1500); await page.evaluate(() => { scrollTo(0, document.documentElement.scrollHeight); }); await page.waitForTimeout(1500);
    const slot = await box(page, '.foot-slot'), ask = await box(page, '.foot-ask'), links = await box(page, '.foot-links li:last-child');
    expect(slot.top).toBeGreaterThanOrEqual(0); expect(slot.bottom).toBeLessThanOrEqual(height); expect(ask.right).toBeLessThan(slot.left + slot.width / 2); expect(links.right).toBeLessThan(slot.left + slot.width / 2);
  }
});
