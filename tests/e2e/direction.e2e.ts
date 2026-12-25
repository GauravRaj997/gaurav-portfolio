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
  test('the dial and the sheet lie over the edge of the next section, and over none of its words', async ({ page }) => {
    await settled(page);
    for (const [thing, next, words] of [['.arc .dial', '#gategard', '#gategard h2'], ['.med .sheet', '#building', '#building h2']] as const) { await page.locator(thing).evaluate((e) => { scrollTo(0, e.getBoundingClientRect().top + scrollY); }); await page.waitForTimeout(1700); /* the sheet slides in */ const a = await box(page, thing), b = await box(page, next), c = await box(page, words); expect(a.bottom).toBeGreaterThan(b.top + 15); expect(a.bottom).toBeLessThan(c.top); }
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
