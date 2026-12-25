import type { Page } from '@playwright/test';
import { bring, DESKTOP, expect, open, PHONE, test } from './page';

// What the independent reviewers found, kept found. docs/v3-quality.md has the reports.
const live = async (page: Page, path = '/') => { await open(page, path); await expect(page.locator('html')).toHaveClass(/\bgl\b/, { timeout: 20_000 }); };
/** One finger, by the browser's own touch events, so touch-action counts. Returns how far the page went. */
async function swipe(page: Page, x: number, y: number, by: number) {
  const cdp = await page.context().newCDPSession(page), from = await page.evaluate(() => scrollY);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - by * i / 12 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(700);
  return await page.evaluate(() => scrollY) - from;
}
const apart = (page: Page, a: string, b: string) => page.evaluate(([a, b]) => {
  const boxes = (s: string) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height), hits: string[] = [];
  for (const p of boxes(a ?? '')) for (const q of boxes(b ?? '')) { const w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (w > 1 && h > 1) hits.push(`${Math.round(w)}x${Math.round(h)}`); }
  return hits;
}, [a, b] as const);

test.describe('phone', () => {
  test.use(PHONE);
  test('a phone turned at the end of the page keeps its opening', async ({ page }) => {
    test.setTimeout(60_000);
    await live(page);
    await page.evaluate(() => { scrollTo(0, document.documentElement.scrollHeight); }); await expect(page.locator('.foot-set canvas')).toBeAttached();
    await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(600); await page.setViewportSize(PHONE.viewport); await page.waitForTimeout(900);
    await page.evaluate(() => { scrollTo(0, 0); }); await page.waitForTimeout(900);
    await expect(page.locator('.stage .set canvas')).toBeAttached();
    for (const hidden of ['.layers', '.p-product', '.p-logic', '.p-data', '.p-together']) await expect(page.locator(hidden)).toHaveClass(/gone/);
  });
  test('a phone turned with the menu open can still be scrolled', async ({ page }) => {
    await open(page, '/about');
    await page.getByRole('button', { name: 'Menu' }).tap(); await expect(page.getByRole('dialog')).toBeVisible();
    await page.setViewportSize({ width: 844, height: 390 }); await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.locator('html')).not.toHaveClass(/held/);
    expect(await swipe(page, 400, 300, 200)).toBeGreaterThan(100);
  });
  for (const path of ['/', '/work/medread']) test(`a swipe that starts on the reading glass scrolls ${path}, and the copy fills in`, async ({ page }) => {
    await open(page, path); await bring(page, '.sheet', .2);
    const glass = await page.locator('.sheet > .loupe').boundingBox();
    if (!glass) throw new Error('no glass');
    expect(await swipe(page, glass.x + glass.width * .4, glass.y + glass.height * .5, 220)).toBeGreaterThan(120);
    await bring(page, '.copy', .2); await expect(page.locator('.copy li.read')).toHaveCount(3);
  });
  test('the form under the thumb covers no row, no reason and no link', async ({ page }) => {
    test.setTimeout(60_000);
    for (const size of [PHONE.viewport, { width: 390, height: 664 }, { width: 360, height: 740 }, { width: 430, height: 932 }]) {
      await page.setViewportSize(size); await live(page);
      for (const [windows, scene] of [[2.1, '.p-product a'], [2.8, '.p-logic :is(dt, dd)'], [3.45, '.p-data :is(th, td)']] as const) {
        await page.evaluate((w) => { scrollTo(0, w * innerHeight); }, windows); await page.waitForTimeout(900);
        expect(await apart(page, '.entry', scene), `${scene} at ${size.width}x${size.height}`).toEqual([]);
      }
    }
  });
});

test.describe('desktop', () => {
  test.use(DESKTOP);
  test('slow fonts hold nothing back', async ({ page }) => {
    const { promise: held, resolve: letGo } = Promise.withResolvers<undefined>();
    await page.route('https://api.fontshare.com/**', async (route) => { await held; await route.continue(); });
    await page.goto('/', { waitUntil: 'commit' });
    await expect.poll(() => page.evaluate(() => performance.getEntriesByName('first-contentful-paint').length), { timeout: 4000 }).toBe(1);
    await expect(page.locator('html')).toHaveClass(/\brun\b/, { timeout: 4000 });
    letGo(undefined); await expect.poll(() => page.evaluate(() => document.fonts.check('600 80px "Clash Display"') && [...document.fonts].some((f) => f.family.includes('Clash Display') && f.status === 'loaded')), { timeout: 10_000 }).toBe(true);
  });
  test('the choice that was made can be read under the pointer', async ({ page }) => {
    await open(page); await bring(page, '.gate-tool .ask', .5);
    await page.locator('.ask label', { hasText: 'Dog' }).click(); await page.waitForTimeout(500);
    const [text, ground] = await page.locator('.ask label', { hasText: 'Dog' }).locator('span').evaluate((e) => { const s = getComputedStyle(e); return [s.color, s.backgroundColor]; });
    expect(ground).toBe('rgb(238, 236, 228)'); expect(text).toBe('rgb(27, 27, 24)');
  });
  test('the header marks no section at the top of the page', async ({ page }) => {
    await open(page); await bring(page, '#winter-arc', .2); await expect(page.locator('.rail a[data-to=work]')).toHaveAttribute('aria-current', 'location');
    await page.evaluate(() => { scrollTo(0, 0); }); await expect(page.locator('.rail a[aria-current]')).toHaveCount(0);
  });
  for (const width of [1024, 1280, 1440, 1920]) test(`no station is printed over its heading at ${width}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); await page.setViewportSize({ width, height: 900 });
    for (const path of ['/work/gategard', '/work/medread']) { await open(page, path); expect(await apart(page, 'section:has(.way) > h2', '.way-text'), path).toEqual([]); }
  });
  test('two teams that changed places stay in their bays at another width', async ({ page }) => {
    await open(page, '/work/igri'); await bring(page, '.swap', .3);
    await page.getByRole('button', { name: 'Save as one step' }).click(); await page.waitForTimeout(3600);
    await page.setViewportSize({ width: 1024, height: 768 }); await page.waitForTimeout(400);
    const off = await page.evaluate(() => { const y = (s: string) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect().top).sort((a, b) => a - b), t = y('.tile'), b = y('.bay'); return t.map((v, i) => Math.round(v - (b[i] ?? 0))); });
    expect(off).toEqual([10, 10]);
  });
});

for (const [name, size] of [['landscape phone', { width: 844, height: 390 }], ['desktop', DESKTOP.viewport], ['phone', PHONE.viewport]] as const) test(`with less movement no words lie over the board, ${name}`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.setViewportSize(size); await open(page);
  expect(await apart(page, '.igri .behind', '.p-product, .p-logic, .p-data')).toEqual([]);
});
