import { expect, type Page, test } from '@playwright/test';

// What the five reviewers of V3.5 found, each kept as the steps that showed it.
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const open = async (page: Page, path: string) => { await page.goto(path); await expect(page.locator('html')).toHaveClass(/\brun\b/); };

test('a time typed in parts is the time that stays', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page, '/work/winter-arc');
  for (const [name, keys, want] of [['Leave home', '1000AM', '10:00'], ['Sleep', '1115PM', '23:15']] as const) {
    const field = page.locator('.times').getByLabel(name, { exact: true }); await field.focus();
    for (const key of keys) await page.keyboard.type(key);
    await expect(field).toHaveValue(want); await field.blur(); await expect(field).toHaveValue(want); await expect(page.locator('.kept')).toHaveText('');
  }
});

test('a day that starts before midnight keeps every name at its own place on the dial', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page, '/work/winter-arc');
  for (const [name, times] of [['returnHomeTime', 3], ['bedTime', 4], ['wakeTime', 7]] as const) { await page.locator(`.puck[data-name=${name}]`).focus(); for (let i = 0; i < times; i++) await page.keyboard.press('PageDown'); }
  await page.waitForTimeout(500);
  const far = await page.evaluate(() => {
    const dial = document.querySelector('.dial')?.getBoundingClientRect(); if (!dial) return 999;
    const deg = (r: DOMRect) => Math.atan2(r.top + r.height / 2 - dial.top - dial.height / 2, r.left + r.width / 2 - dial.left - dial.width / 2) * 180 / Math.PI;
    const text = document.querySelector('.item[data-id=wake] text'), puck = document.querySelector('.puck[data-name=wakeTime]'); if (!text || !puck) return 999;
    return Math.abs(((deg(text.getBoundingClientRect()) - deg(puck.getBoundingClientRect()) + 540) % 360) - 180);
  });
  expect(far).toBeLessThan(30);
});

test('a laptop at 400 percent reads in one column, with nothing past the edge', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 225 }); await page.emulateMedia({ reducedMotion: 'reduce' }); // finished frames: some rows on About slide in from the side
  for (const path of ['/', '/about', '/work/igri', '/work/winter-arc', '/work/gategard', '/work/medread', '/contact']) {
    await open(page, path);
    const cut = await page.evaluate(() => {
      const out: string[] = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const e = walk.currentNode.parentElement, text = walk.currentNode.textContent?.trim() ?? ''; if (!e || text.length < 2 || !e.checkVisibility() || e.closest('.vh, [aria-hidden=true], script, style, noscript, svg, dialog, .phones')) continue;
        const range = document.createRange(); range.selectNodeContents(walk.currentNode); const r = range.getBoundingClientRect(); if (r.width && r.right > innerWidth + 3) out.push(text.slice(0, 30));
      }
      return out;
    });
    expect(cut, path).toEqual([]);
  }
});

test('without 3D the note under the gate stands clear of the controls', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; }); await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, '/work/gategard'); await expect(page.locator('.gate-tool')).toHaveClass(/drawn/);
  const note = await page.locator('.yard-note').boundingBox(), first = await page.locator('.ask legend').first().boundingBox();
  expect(note && first && note.y + note.height <= first.y + 1).toBe(true);
});

test('going back to the homepage again and again ends at the same place', async ({ page }) => {
  await open(page, '/'); const link = page.locator('.foot').getByRole('link').first(); await link.scrollIntoViewIfNeeded(); await page.waitForTimeout(700);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let i = 0; i < 3; i++) { await page.goto('/contact'); await page.goBack(); await page.waitForTimeout(900); }
  expect(Math.abs(await page.evaluate(() => document.documentElement.scrollHeight) - height)).toBeLessThan(4);
  expect(await page.locator('.log li').count()).toBeGreaterThan(0);
});

test.describe('on a phone', () => {
  test.use(PHONE);
  test('a picture closed after the phone was turned leaves the reader at that picture', async ({ page }) => {
    await open(page, '/work/gategard'); const picture = page.locator('a.view').nth(2); await picture.scrollIntoViewIfNeeded(); await page.waitForTimeout(600); await picture.tap();
    await expect(page.locator('dialog.viewer')).toBeVisible(); await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(900);
    await page.getByRole('button', { name: 'Close' }).tap(); await page.waitForTimeout(500);
    const box = await picture.boundingBox(); expect(box && box.y < 390 && box.y + box.height > 0).toBe(true);
  });
  test('"See the projects" ends with its heading in view, clear of the buttons on top', async ({ page }) => {
    await open(page, '/'); await page.goto('/#work'); await page.waitForTimeout(2500);
    const top = (await page.locator('.p-together h2').boundingBox())?.y ?? -1; expect(top).toBeGreaterThan(20); expect(top).toBeLessThan(200);
  });
  test('the first touch ends the telling of the day', async ({ page }) => {
    await open(page, '/work/winter-arc'); await page.locator('.dial').scrollIntoViewIfNeeded(); await expect(page.locator('.arc-tool')).toHaveClass(/telling/);
    await page.locator('.hub').tap(); await expect(page.locator('.arc-tool')).not.toHaveClass(/telling/); await expect(page.locator('.item:not(.told)')).toHaveCount(0);
  });
});

test('high contrast shows what is chosen and what has the focus', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' }); await open(page, '/work/winter-arc');
  const chosen = page.locator('.midnight input:checked + span'), other = page.locator('.midnight input:not(:checked) + span').first(); await chosen.scrollIntoViewIfNeeded();
  const colour = (l: typeof chosen) => l.evaluate((e) => getComputedStyle(e).backgroundColor); expect(await colour(chosen)).not.toBe(await colour(other));
  await page.locator('.midnight input:checked').focus(); await page.keyboard.press('ArrowRight'); expect(await chosen.evaluate((e) => getComputedStyle(e).outlineStyle)).toBe('solid');
});
