// What V3.5 added: the table says what it is, every demo shows what follows from a change, and one viewer opens every picture.
import type { Page } from '@playwright/test';
import { bring, DESKTOP, expect, open, PHONE, test, violations } from './page';

const CASES = ['/work/igri', '/work/winter-arc', '/work/gategard', '/work/medread'] as const;
const viewer = (page: Page) => page.locator('dialog.viewer');
const press = async (page: Page, name: string, times = 1) => { for (let i = 0; i < times; i++) await page.getByRole('button', { name, exact: true }).click(); };

for (const [shape, use] of [['desktop', DESKTOP], ['phone', PHONE]] as const) test.describe(shape, () => {
  test.use(use);

  test('the table says it is the overall one, the form says it is match 2, and saving says what moved', async ({ page }) => {
    await open(page, '/work/igri');
    await expect(page.locator('.bd-scope')).toBeVisible(); await expect(page.locator('.bd-scope')).toContainText('after two matches');
    await expect(page.locator('.entry-who')).toContainText('Match 2 result'); await expect(page.locator('.entry-who')).toContainText('Team Charlie');
    const note = page.locator('.bd-note');
    await press(page, 'More kills'); await press(page, 'Save');
    await expect(note).toHaveText(/^Match 2 saved\. Charlie moves from fourth to third overall with 26 points\./); await expect(note).toBeInViewport();
    await expect(page.locator('tr[data-team=Charlie] .bd-move')).toContainText('4th');
    await press(page, 'Reset'); await expect(note).not.toContainText('saved.'); await expect(page.locator('tr[data-team=Charlie] .bd-move')).toHaveText('');
    await press(page, 'More kills'); await press(page, 'Save'); await expect(note).toContainText('to third overall');
    // Changed back, it is said again, from where the team stands now.
    await press(page, 'Fewer kills'); await press(page, 'Save'); await expect(note).toContainText('Charlie moves from third to fourth overall with 25 points.');
  });

  test('a place that is taken is refused and the table does not claim anything was saved', async ({ page }) => {
    await open(page, '/work/igri');
    await press(page, 'One place higher'); await press(page, 'Save');
    await expect(page.locator('.bd-note')).not.toContainText('saved. Charlie'); await expect(page.locator('tr[data-team=Charlie] .bd-p')).toHaveText('25');
  });

  test('the two ways to swap keep their results, so they can be compared, and can be tried again', async ({ page }) => {
    await open(page, '/work/igri');
    const single = page.locator('[data-try=single]'), step = page.locator('[data-try=step]');
    for (let round = 0; round < 2; round++) {
      await press(page, 'Save one team at a time'); await expect(single).toHaveClass(/done/, { timeout: 6000 }); await expect(single.locator('li').first()).toHaveAttribute('data-is', 'no'); await expect(single.locator('li').nth(1)).toHaveAttribute('data-is', 'skip');
      await press(page, 'Save as one step'); await expect(step).toHaveClass(/done/, { timeout: 6000 }); for (const li of await step.locator('li').all()) await expect(li).toHaveAttribute('data-is', 'ok');
      await expect(single).toContainText('Refused.'); await expect(step).toContainText('Both places are right.');
    }
  });

  test('moving one time shows how far every row went, and says when it cannot go further', async ({ page }) => {
    await open(page, '/work/winter-arc'); await bring(page, '.dial', .1);
    await expect(page.locator('.hub-time')).toHaveText('22:30', { timeout: 8000 }); // the day has been told once
    const puck = page.locator('.puck[data-name=leaveHomeTime]'); await puck.focus(); for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('.hub-shift')).toHaveText('45 min later'); await expect(page.locator('.plan li[data-id=lunch] em')).toHaveText('+0:45'); await expect(page.locator('.plan li').first().locator('em')).toHaveText('');
    for (let i = 0; i < 14; i++) await page.keyboard.press('PageUp'); await expect(page.locator('.hub-shift')).toHaveText('Stops at Back home');
    // Every row is set in the app's own type, whatever part of the day it belongs to.
    expect(new Set(await page.locator('.plan li').evaluateAll((all) => all.map((e) => getComputedStyle(e).fontFamily))).size).toBe(1);
  });

  test('every answer at the gate is written down, newest first', async ({ page }) => {
    await open(page, '/work/gategard'); const log = page.locator('.log li');
    await expect(log.first()).toContainText('Denied'); await page.locator('.ask input[value=person]').check({ force: true });
    await expect(log.first()).toContainText('Person, walkway'.toLowerCase(), { timeout: 6000 }); await expect(log.first()).toContainText('Allowed'); await expect(log.nth(1)).toContainText('bicycle, walkway');
    await page.locator('#camera-sure').fill('41'); await expect(log.first()).toContainText('Not sure', { timeout: 6000 }); await expect(log.first()).toContainText('below threshold');
    expect(await log.count()).toBeLessThanOrEqual(3);
  });

  test('a picture opens large, is zoomed, and gives the page back as it was', async ({ page }) => {
    await open(page, '/work/igri'); const link = page.locator('a.view[data-focus=admin-enter-results]'); await link.scrollIntoViewIfNeeded(); await page.waitForTimeout(900);
    await link.click(); await expect(viewer(page)).toBeVisible(); await expect(viewer(page).getByRole('button', { name: 'Close' })).toBeFocused();
    await expect(viewer(page)).toContainText('One match, entered and saved in one go.');
    await expect.poll(() => viewer(page).locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1920); // the whole capture
    const wide = () => viewer(page).locator('img').evaluate((i) => i.getBoundingClientRect().width), fit = viewer(page).getByRole('button', { name: 'Fit' }), zoom = viewer(page).getByRole('button', { name: 'Zoom in' });
    if (await fit.isVisible()) await fit.click(); // on a phone it opens on the part the page showed
    await page.waitForTimeout(600); const small = await wide(); expect(small).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
    await zoom.click(); expect(await wide()).toBeGreaterThan(small * 1.5);
    await expect(page.locator('html')).toHaveClass(/held/); const y = await page.evaluate(() => scrollY);
    for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); expect(await page.evaluate(() => { const a = document.activeElement; return !a || a === document.body || Boolean(a.closest('.viewer')); })).toBe(true); }
    expect(await violations(page)).toEqual([]);
    await page.keyboard.press('Escape'); await expect(viewer(page)).toBeHidden(); await expect(link).toBeFocused(); expect(await page.evaluate(() => scrollY)).toBe(y); await expect(page.locator('html')).not.toHaveClass(/held/);
    // By keyboard, and closed by its button.
    await page.keyboard.press('Enter'); await expect(viewer(page)).toBeVisible(); await page.keyboard.press('Enter'); await expect(viewer(page)).toBeHidden();
  });

  test('no picture is stretched, squeezed, blurred or wider than the page', async ({ page }) => {
    test.setTimeout(60_000);
    for (const path of [...CASES, '/about']) {
      await open(page, path); await page.evaluate(async () => { for (let at = 0; at < document.body.scrollHeight; at += innerHeight * .7) { scrollTo(0, at); await new Promise((r) => setTimeout(r, 50)); } });
      const bad = await page.locator('main img').evaluateAll(async (all) => { const out: string[] = []; for (const i of all) { if (!(i instanceof HTMLImageElement) || !i.checkVisibility()) continue; i.scrollIntoView({ block: 'center' }); await new Promise(requestAnimationFrame); for (let k = 0; k < 60 && !(i.complete && i.naturalWidth); k++) await new Promise((r) => setTimeout(r, 50));
        const w = i.offsetWidth, h = i.offsetHeight, fit = getComputedStyle(i).objectFit, bent = (w / h) / (i.naturalWidth / i.naturalHeight), name = i.currentSrc.split('/').pop() ?? '';
        const real = Number(/w=(\d+)/.exec(i.currentSrc)?.[1] ?? 0) || i.naturalWidth; if (!i.naturalWidth) out.push(`${name} did not load`);
        if (fit === 'fill' && Math.abs(bent - 1) > .02) out.push(`${name} bent ${bent.toFixed(2)}`); if (real < w * .9) out.push(`${name} ${String(real)} for ${String(w)}`); } return out; });
      expect(bad, path).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
    }
  });

  test('from the homepage to a project and back lands where it left, and nothing is told twice', async ({ page }) => {
    await open(page); await bring(page, '#winter-arc', .1); const link = page.locator('a[href="/work/winter-arc"]:visible').last(); await link.scrollIntoViewIfNeeded(); await page.waitForTimeout(400); const y = await page.evaluate(() => scrollY);
    await link.click(); await expect(page).toHaveURL(/winter-arc/); await expect(page.locator('html')).toHaveClass(/\brun\b/); expect(await page.evaluate(() => scrollY)).toBe(0);
    await page.goBack(); await expect(page).toHaveURL(/\/$/); await expect.poll(() => page.evaluate((a) => Math.abs(scrollY - a), y), { timeout: 8000 }).toBeLessThan(60);
    await page.goForward(); await expect(page).toHaveURL(/winter-arc/); await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});

test.describe('phone', () => {
  test.use(PHONE);
  test('a desktop screen shows its important part, larger than the whole would be', async ({ page }) => {
    await open(page, '/work/gategard');
    for (const name of ['rules', 'events', 'event-detail']) { const r = await page.locator(`a.view[data-focus=${name}]`).evaluate((a) => (a.querySelector('img')?.offsetWidth ?? 0) / (a instanceof HTMLElement ? a.offsetWidth : 1)); expect(r, name).toBeGreaterThan(1.9); }
    // Turning the phone keeps the picture open.
    await page.locator('a.view[data-focus=rules]').scrollIntoViewIfNeeded(); await page.waitForTimeout(700); await page.locator('a.view[data-focus=rules]').click(); await expect(viewer(page)).toBeVisible();
    await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(500); await expect(viewer(page)).toBeVisible(); await viewer(page).getByRole('button', { name: 'Close' }).click(); await expect(viewer(page)).toBeHidden(); await expect(page.locator('html')).not.toHaveClass(/held/);
  });
  test('the smallest phone has the scope, the form and the confirmation', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 }); await open(page, '/work/igri'); await expect(page.locator('.bd-scope')).toBeVisible();
    await press(page, 'More kills'); await press(page, 'Save'); await expect(page.locator('.bd-note')).toContainText('Charlie moves from fourth to third overall'); expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });
});

test.describe('when something is missing', () => {
  test('without the full capture the smaller one stays, and it is said', async ({ page }) => {
    await open(page, '/work/igri'); const link = page.locator('a.view').first(); await link.scrollIntoViewIfNeeded(); await page.waitForTimeout(800);
    const full = await link.getAttribute('href') ?? ''; await page.route(`**${full}`, (route) => route.fulfill({ status: 200, contentType: 'text/plain', body: 'not a picture' }));
    await link.click(); await expect(viewer(page).locator('[role=status]')).toHaveText('The full picture did not load. This is the smaller one.'); expect(await viewer(page).locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  });
  test.describe('no JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('pictures are plain links to the whole capture, and every demo still says how it ends', async ({ page, request }) => {
      await page.goto('/work/igri'); for (const link of await page.locator('a.view').all()) expect((await request.get(await link.getAttribute('href') ?? '')).headers()['content-type']).toContain('image/');
      await expect(page.locator('[data-try=single]')).toContainText('Refused.'); await expect(page.locator('[data-try=step]')).toContainText('Both places are right.');
    });
  });
});

test('reduced motion: the demos answer at once, and the viewer does not fly', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page, '/work/winter-arc');
  await expect(page.locator('.plan li').last()).toBeVisible(); await expect(page.locator('.dial .telling')).toHaveCount(0);
  await page.locator('a.view').first().click(); await expect(viewer(page)).toBeVisible(); expect(await viewer(page).locator('img').evaluate((i) => getComputedStyle(i).transform)).toBe('none');
  await page.keyboard.press('Escape'); await open(page, '/work/igri'); await press(page, 'Save as one step'); await expect(page.locator('[data-try=step]')).toHaveClass(/done/, { timeout: 700 });
});

test('the archive holds every version, and the sentence counts them', async ({ page }) => {
  await open(page, '/about'); const names = page.locator('.selector button'); await expect(names).toHaveText(['V1', 'V2', 'V3', 'V3.1', 'V3.2', 'V3.3', 'V3.4', 'V3.5']);
  await expect(page.locator('.again-text')).toContainText('It worked seven versions ago.'); // the first is seven before this one
  for (const name of await names.all()) { await name.click(); await expect(page.locator('.proofs figure:not([hidden]) figcaption b')).toHaveText(await name.textContent() ?? ''); }
  await expect(page.locator('.proofs figure:not([hidden]) figcaption')).toContainText('This one.'); await expect(page.locator('.proofs figcaption', { hasText: 'This one.' })).toHaveCount(1);
});
