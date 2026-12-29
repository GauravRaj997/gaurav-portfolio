import type { Page } from '@playwright/test';
import { DESKTOP, expect, open, PHONE, test, violations } from './page';

// The letter becomes a working product: forwards, backwards, interrupted, and without a graphics card.
const live = async (page: Page, path = '/') => { await open(page, path); await expect(page.locator('html')).toHaveClass(/\bgl\b/, { timeout: 20_000 }); };
/** Scrolls there with a wheel, as a hand would, and waits until the scene has followed. */
async function wheel(page: Page, windows: number, step = 180) {
  await page.mouse.move(700, 40);
  const to = await page.evaluate((w) => Math.round(w * innerHeight), windows);
  for (let i = 0; i < 90; i++) { const d = to - await page.evaluate(() => scrollY); if (Math.abs(d) < 3) break; await page.mouse.wheel(0, Math.sign(d) * Math.min(step, Math.abs(d))); await page.waitForTimeout(16); }
  await page.waitForTimeout(900);
}
/** Where the page inside the plate really is, against the slot the layout keeps for it. */
const misplaced = (page: Page) => page.evaluate(() => {
  const a = document.querySelector('.behind')?.getBoundingClientRect(), b = document.querySelector('.slot-screen')?.getBoundingClientRect();
  return a && b ? Math.max(Math.abs(a.left + a.width / 2 - b.left - b.width / 2), Math.abs(a.top - b.top), Math.abs(a.height - b.height)) : NaN;
});
/** A blocked click makes Playwright scroll the button about, and in a pinned scene that scrolls the button's own scene away. So it waits until the button is back. */
const back = (page: Page) => expect(page.locator('.hero')).not.toHaveClass(/gone/);
const shown = (page: Page, text: string) => page.locator(text).evaluate((e) => Number(getComputedStyle(e).opacity));

test.describe('desktop', () => {
  test.use(DESKTOP);

  test('letter, plates, product, logic, data, together, and all the way back', async ({ page }) => {
    test.setTimeout(90_000);
    await live(page);
    const hero = page.locator('.hero'), board = page.locator('.behind');
    await expect(hero).not.toHaveClass(/gone/);
    await wheel(page, .92); await expect(page.locator('.layers')).not.toHaveClass(/gone/); await expect(hero).toHaveClass(/gone/);
    for (const name of ['Interface', 'Logic', 'Data', 'Delivery']) await expect(page.locator('.layers').getByRole('heading', { name })).toBeInViewport();
    await wheel(page, 2); await expect(board).toHaveClass(/ready/); expect(await misplaced(page)).toBeLessThan(2);
    await expect(page.locator('.p-product')).not.toHaveClass(/gone/);
    await wheel(page, 2.85); await expect(page.locator('.p-logic')).not.toHaveClass(/gone/); await expect(page.locator('.p-product')).toHaveClass(/gone/); expect(await misplaced(page)).toBeLessThan(2);
    await wheel(page, 3.5); await expect(page.locator('.p-data')).not.toHaveClass(/gone/); expect(await misplaced(page)).toBeLessThan(2);
    await wheel(page, 4.35); await expect(page.locator('.p-together')).not.toHaveClass(/gone/); await expect(page.locator('html')).not.toHaveClass(/dim/);
    await wheel(page, 2, 900); await expect(board).toHaveClass(/ready/); expect(await misplaced(page)).toBeLessThan(2);
    await wheel(page, 0, 900); await expect(hero).not.toHaveClass(/gone/);
    await expect.poll(() => shown(page, '.hero')).toBe(1);
  });

  test('changing direction many times leaves nothing behind', async ({ page }) => {
    test.setTimeout(60_000);
    await live(page); await page.mouse.move(700, 40);
    for (let i = 0; i < 24; i++) { await page.mouse.wheel(0, i % 3 === 2 ? -1400 : 1100); await page.waitForTimeout(45); }
    await wheel(page, 0, 1200);
    await expect.poll(() => shown(page, '.hero')).toBe(1);
    for (const gone of ['.layers', '.p-product', '.p-logic', '.p-data', '.p-together']) await expect(page.locator(gone)).toHaveClass(/gone/);
  });

  test('the button opens it, any wheel takes the page back', async ({ page }) => {
    await live(page);
    await page.getByRole('button', { name: 'Open the G' }).click(); await page.waitForTimeout(900);
    await page.mouse.move(700, 400); await page.mouse.wheel(0, 20); await page.waitForTimeout(150);
    const y = await page.evaluate(() => scrollY); await page.waitForTimeout(900);
    expect(Math.abs(await page.evaluate(() => scrollY) - y)).toBeLessThan(30);
    await page.evaluate(() => { scrollTo(0, 0); }); await back(page);
    await page.getByRole('button', { name: 'Open the G' }).click();
    await expect(page.locator('.behind')).toHaveClass(/ready/, { timeout: 8000 });
    await expect(page.locator('.p-product')).not.toHaveClass(/gone/);
  });

  test('pulled apart by hand it opens; pulled a little it closes again', async ({ page }) => {
    await live(page);
    const g = await page.locator('.grab').boundingBox();
    if (!g) throw new Error('nothing to hold');
    const x = g.x + g.width * .3, y = g.y + g.height * .5;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 60, y, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(900);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.mouse.click(x, y, { button: 'right' }); await page.waitForTimeout(500); expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.keyboard.press('Escape');
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 340, y, { steps: 10 }); await page.mouse.up();
    await expect(page.locator('.behind')).toHaveClass(/ready/, { timeout: 8000 });
  });

  test('a changed result goes through the plates: refused whole, then saved and ranked', async ({ page }) => {
    test.setTimeout(60_000);
    await live(page); await wheel(page, 2);
    const place = page.locator('.step[data-field=placement]'), up = place.getByRole('button').first(), save = page.getByRole('button', { name: 'Save' }), row = (t: string) => page.locator(`.bd tr[data-team=${t}]`);
    // Charlie from 4th to 1st, which Bravo holds.
    await up.click(); await expect(page.locator('.p-logic')).not.toHaveClass(/gone/, { timeout: 5000 }); // the page went to the plate that answers
    await up.click(); await up.click(); await expect(place.locator('output')).toHaveText('1st');
    await save.click(); await expect(page.locator('.why')).toContainText('nothing saved'); await expect(row('Charlie').locator('.bd-p')).toHaveText('25');
    await row('Bravo').getByRole('button').click(); for (let i = 0; i < 3; i++) await place.getByRole('button').last().click();
    await save.click();
    await expect(row('Charlie').locator('.bd-p')).toHaveText('32', { timeout: 8000 }); await expect(row('Bravo').locator('.bd-p')).toHaveText('40');
    await expect(page.locator('.bd-no').first()).toHaveText('1');
    await expect(page.locator('.p-data')).not.toHaveClass(/gone/, { timeout: 5000 });
    await expect(page.locator('.rows tbody tr').first()).toContainText('Team Charlie');
    expect(await violations(page)).toEqual([]);
  });

  test('nothing is drawn while nothing moves, or while it is off the screen', async ({ page }) => {
    await live(page, '/?probe');
    const count = () => page.evaluate(() => { const w = window as unknown as { probe: { object: { render(): void } }; drawn?: number }; if (w.drawn === undefined) { w.drawn = 0; const real = w.probe.object.render.bind(w.probe.object); w.probe.object.render = () => { w.drawn = (w.drawn ?? 0) + 1; real(); }; } return w.drawn; });
    await page.waitForTimeout(3500); await count(); await page.waitForTimeout(1000); expect(await count()).toBeLessThan(3);
    await page.evaluate(() => { document.querySelector('#medread')?.scrollIntoView(); }); await page.waitForTimeout(1200);
    const before = await count(); await page.mouse.move(300, 300); await page.mouse.move(900, 500, { steps: 10 }); await page.waitForTimeout(600);
    expect(await count()).toBe(before);
  });

  test('nothing is drawn for a visitor who arrived further down', async ({ page }) => {
    await live(page, '/?probe#medread'); await page.waitForTimeout(1200);
    const drawn = await page.evaluate(async () => { const o = (window as unknown as { probe: { object: { render(): void } } }).probe.object, real = o.render.bind(o); let n = 0; o.render = () => { n++; real(); }; for (let i = 0; i < 30; i++) { dispatchEvent(new PointerEvent('pointermove', { clientX: i * 40, clientY: 300 })); await new Promise(requestAnimationFrame); } return n; });
    expect(drawn).toBe(0);
  });

  test('losing the graphics card leaves the finished page, at the place it was', async ({ page }) => {
    page.removeAllListeners('console'); // three.js reports the loss itself
    await live(page); await wheel(page, 2);
    await page.evaluate(() => { document.querySelector<HTMLCanvasElement>('.stage canvas')?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); });
    await expect(page.locator('html')).toHaveClass(/nogl/); await expect(page.locator('html')).toHaveClass(/flat/);
    await expect(page.locator('.igri')).toBeInViewport();
    await page.getByRole('button', { name: 'More kills' }).click(); await expect(page.locator('.sum .total')).toContainText('26');
    await page.getByRole('contentinfo').scrollIntoViewIfNeeded(); await expect(page.locator('.foot-set .poster')).toHaveCSS('opacity', '1');
  });

  test('without WebGL there is no blank place and the product works', async ({ page }) => {
    await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
    page.removeAllListeners('console');
    await open(page);
    await expect(page.locator('html')).toHaveClass(/nogl/, { timeout: 15_000 });
    await expect(page.locator('.still.letter')).toBeVisible();
    await expect(page.locator('.layers .flat-only img')).toBeAttached();
    await page.getByRole('button', { name: 'More kills' }).click(); await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('.bd tr[data-team=Charlie] .bd-p')).toHaveText('26');
  });

  test('if the 3D part cannot be fetched, the finished page takes over', async ({ page }) => {
    await page.route(/_astro\/object\..*\.js/, (route) => route.abort()); page.removeAllListeners('console');
    await open(page);
    await expect(page.locator('html')).toHaveClass(/nogl/, { timeout: 8000 }); await expect(page.locator('html')).toHaveClass(/flat/);
    await page.getByRole('button', { name: 'More kills' }).click(); await expect(page.locator('.sum .total')).toContainText('26');
  });

  test('if no script arrives at all, the page still finishes', async ({ page }) => {
    await page.route(/_astro\/.*\.js/, (route) => route.abort()); page.removeAllListeners('console');
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/flat/, { timeout: 12_000 });
    await expect(page.locator('.still.letter')).toBeVisible(); await expect(page.getByRole('heading', { name: 'IGRI Season 2' })).toBeVisible();
  });

  test('a new window size in the middle of it keeps the product where it belongs', async ({ page }) => {
    await live(page); await wheel(page, 2);
    await page.setViewportSize({ width: 1180, height: 760 }); await page.waitForTimeout(900); await wheel(page, 2);
    await expect(page.locator('.behind')).toHaveClass(/ready/); expect(await misplaced(page)).toBeLessThan(2);
  });

  test('the page ends with the letter closed, on the same canvas', async ({ page }) => {
    await live(page, '/?probe');
    await page.evaluate(() => { scrollTo(0, document.documentElement.scrollHeight); });
    await expect(page.locator('.foot-set canvas')).toBeVisible();
    await expect.poll(() => page.evaluate(() => { const { parts, screws } = (window as unknown as { probe: { object: { state: { parts: Record<string, number[]>; screws: number } } } }).probe.object.state; return Math.abs(parts['face']?.[2] ?? 9) + Math.abs(screws); })).toBeLessThan(.02);
    await expect(page.getByRole('heading', { name: 'Tell me what you need built.' })).toBeInViewport();
    await page.evaluate(() => { scrollTo(0, 0); });
    await expect(page.locator('.stage .set canvas')).toBeAttached();
  });
});

test.describe('phone', () => {
  test.use(PHONE);
  test('the button opens it, the form is under the thumb, and what is saved outlives a turn of the phone', async ({ page }) => {
    test.setTimeout(60_000);
    await live(page);
    // One touch, once the button has come in. `tap()` looks again at what it hit, and by then the page is on its way: it would tap a second time.
    const open = page.getByRole('button', { name: 'Open the G' }); await expect.poll(() => open.locator('xpath=..').evaluate((e) => getComputedStyle(e).clipPath)).toBe('none');
    const b = await open.boundingBox(); if (!b) throw new Error('no button'); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await expect(page.locator('.behind')).toHaveClass(/ready/, { timeout: 8000 }); expect(await misplaced(page)).toBeLessThan(2);
    const form = page.locator('.entry'); await expect(form).toBeInViewport({ ratio: 1 });
    for (const b of await form.locator('button:visible').all()) { const box = await b.boundingBox(); expect(box?.width ?? 0).toBeGreaterThanOrEqual(44); }
    await page.getByRole('button', { name: 'More kills' }).tap(); await page.waitForTimeout(1600);
    await expect(page.locator('.sum .total')).toContainText('26');
    await page.getByRole('button', { name: 'Save' }).tap();
    await expect(page.locator('.bd tr[data-team=Charlie] .bd-p')).toHaveText('26', { timeout: 8000 });
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('html')).toHaveClass(/\bflat\b/);
    await expect(page.locator('.bd tr[data-team=Charlie] .bd-p')).toHaveText('26');
  });
});
