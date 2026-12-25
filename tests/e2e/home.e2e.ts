import { bring, DESKTOP, expect, open, PHONE, tab, test, top, violations } from './page';

test.describe('desktop', () => {
  test.use(DESKTOP);

  test('has its fonts, one heading, and says who he is', async ({ page }) => {
    await open(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Gaurav Raj Gurjar');
    await expect(page).toHaveTitle('Gaurav Raj Gurjar, software engineer');
    const loaded = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', '')); });
    for (const family of ['Clash Display', 'General Sans', 'Anton', 'Inter Board']) expect(loaded).toContain(family);
    expect(await page.locator('link[rel=canonical]').getAttribute('href')).toBeTruthy();
  });

  test('Back pressed while the page is still travelling ends the travel', async ({ page }) => {
    await open(page);
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Work' }).click();
    await page.waitForTimeout(500);
    await page.goBack(); await page.waitForTimeout(2000);
    expect(await page.evaluate(() => scrollY)).toBeLessThan(50);
  });

  test('header links travel to their section, and Back undoes the jump', async ({ page }) => {
    await open(page);
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Work' }).click();
    await expect.poll(() => top(page, '#work'), { timeout: 5000 }).toBeLessThan(4);
    expect(new URL(page.url()).hash).toBe('#work');
    await expect(page.locator('.rail [aria-current]')).toHaveText('Work');
    await page.goBack();
    await expect.poll(() => page.evaluate(() => scrollY), { timeout: 5000 }).toBeLessThan(50);
    await page.goForward();
    await expect.poll(() => top(page, '#work').then(Math.abs), { timeout: 5000 }).toBeLessThan(60);
  });

  for (const id of ['igri', 'winter-arc', 'gategard', 'medread']) test(`a deep link to ${id} opens at it`, async ({ page }) => {
    await open(page, `/#${id}`);
    const place = id === 'igri' ? '#igri.landing' : `#${id}`;
    await expect.poll(() => top(page, place).then(Math.abs), { timeout: 6000 }).toBeLessThan(80);
    if (id === 'igri') await expect(page.getByRole('heading', { name: 'IGRI Season 2' })).toBeInViewport();
  });

  test('GateGard: the tie, the empty case and the unsure case are the program\'s own answers', async ({ page }) => {
    await open(page);
    await bring(page, '.camera', .1);
    const answer = page.locator('.reason'), way = page.locator('.gateway'), sure = page.getByRole('slider', { name: 'How sure the camera is' });
    await expect(answer).toHaveText('Restricted object detected: No bicycles on the walkway. The gate stays shut.');
    await expect(page.locator('.rules .applies')).toHaveCount(2); // both bicycle rules fit; on the tie, no wins
    await page.getByRole('radio', { name: 'Bicycle in the lane' }).check({ force: true });
    await expect(way).toHaveAttribute('data-outcome', 'ALLOWED'); await expect(answer).toContainText('The gate opens.');
    await sure.fill('55'); await expect(way).toHaveAttribute('data-outcome', 'UNKNOWN');
    await sure.fill('45'); await expect(way).toHaveAttribute('data-outcome', 'LOW_CONFIDENCE'); await expect(answer).toContainText('0.45 is below threshold 0.50');
    await sure.fill('86'); await page.locator('[data-thing=backpack]').click(); // pointing at the picture is choosing
    await expect(way).toHaveAttribute('data-outcome', 'MONITOR'); await expect(page.getByRole('radio', { name: 'Bag' })).toBeChecked();
  });

  test('Winter Arc: a handle, the keyboard and a typed time are the same day', async ({ page }) => {
    await open(page);
    await bring(page, '.dial', .1);
    const wake = page.getByRole('slider', { name: 'Wake up' }), first = page.locator('.plan li').first(), typed = page.locator('.times [name=wakeTime]');
    await wake.focus(); await page.keyboard.press('ArrowRight');
    await expect(wake).toHaveAttribute('aria-valuetext', '05:30'); await expect(first).toContainText('5:30 AM'); await expect(typed).toHaveValue('05:30');
    await typed.fill('06:00'); await expect(wake).toHaveAttribute('aria-valuetext', '06:00'); await expect(first).toContainText('6:00 AM');
    const box = await wake.boundingBox(), face = await page.locator('.dial').boundingBox();
    if (!box || !face) throw new Error('no dial');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down();
    await page.mouse.move(face.x + face.width * .02, face.y + face.height * .62, { steps: 8 }); await page.mouse.up();
    await expect(first).not.toContainText('6:00 AM');
    const now = await wake.getAttribute('aria-valuetext');
    await expect(typed).toHaveValue(now ?? '');
    await expect(page.locator('.plan li')).toHaveCount(14);
  });

  test('MedRead: the glass reads each line, and 75% decides who looks', async ({ page }) => {
    await open(page);
    await bring(page, '.sheet', .1);
    const glass = page.getByRole('slider', { name: 'Reading glass' }), copy = page.locator('.copy'), sure = page.getByRole('slider', { name: 'How sure the reader is' });
    await glass.focus(); await page.keyboard.press('End');
    await expect(glass).toHaveAttribute('aria-valuenow', '3', { timeout: 4000 });
    await expect(copy.locator('li.read')).toHaveCount(3);
    await expect(copy.locator('li').nth(1)).toContainText('No match: 57% like Cetirizine');
    await sure.fill('74'); await expect(copy).toHaveAttribute('data-state', 'held'); await expect(copy.locator('.verdict')).toContainText('a person looks first');
    await sure.fill('75'); await expect(copy).toHaveAttribute('data-state', 'clear');
  });

  test('tabbing never lands on something that cannot be seen', async ({ page }) => {
    test.setTimeout(120_000);
    await open(page);
    await expect(page.locator('html')).toHaveClass(/\bgl\b/, { timeout: 15_000 });
    const lost: string[] = [];
    for (let i = 0; i < 90; i++) { const bad = await tab(page); if (bad === undefined) break; if (bad) lost.push(bad); }
    expect(lost).toEqual([]);
  });
});

test.describe('phone', () => {
  test.use(PHONE);

  test('menu opens, holds the focus, closes with Escape and leads to a section', async ({ page }) => {
    await open(page);
    const menu = page.getByRole('dialog', { name: 'Menu' }), button = page.getByRole('button', { name: 'Menu' });
    await button.tap(); await expect(menu).toBeVisible();
    await page.mouse.move(195, 500); await page.mouse.wheel(0, 400); await page.waitForTimeout(300);
    expect(await page.evaluate(() => scrollY)).toBe(0); // the page behind stays where it is
    expect(await violations(page)).toEqual([]);
    await page.keyboard.press('Escape'); await expect(menu).toBeHidden(); await expect(button).toBeFocused();
    await button.tap(); await page.waitForTimeout(900);
    await menu.getByRole('link', { name: 'Work' }).tap();
    await expect(menu).toBeHidden();
    await expect.poll(() => top(page, '#work').then(Math.abs), { timeout: 5000 }).toBeLessThan(8);
  });

  test('a swipe over an instrument scrolls the page and changes nothing', async ({ page }) => {
    await open(page);
    const client = await page.context().newCDPSession(page);
    for (const [selector, value] of [['.dial', '.puck'], ['.camera', '.sure input'], ['.sheet', '.loupe']] as const) {
      await bring(page, selector, .2);
      const before = await page.evaluate(() => scrollY), read = () => page.locator(value).first().evaluate((e) => (e instanceof HTMLInputElement ? e.value : e.getAttribute('aria-valuetext'))), was = await read();
      await client.send('Input.synthesizeScrollGesture', { x: 195, y: 420, yDistance: -200, speed: 900 });
      expect(await page.evaluate(() => scrollY), selector).toBeGreaterThan(before + 100);
      if (selector !== '.sheet') expect(await read(), selector).toBe(was); // scrolling moves the glass on purpose
    }
  });
});

for (const [name, width, height] of [['320', 320, 568], ['360', 360, 640], ['375', 375, 667], ['390', 390, 844], ['412', 412, 915], ['430', 430, 932], ['landscape', 844, 390], ['tablet', 768, 1024], ['820', 820, 1180], ['small laptop', 1024, 768], ['1280', 1280, 720], ['laptop', 1366, 768], ['desktop', 1440, 900], ['1536', 1536, 864], ['wide', 1920, 1080], ['ultrawide', 2560, 1080]] as const) {
  test(`nothing runs past the side at ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

for (const [name, options] of [['desktop', DESKTOP], ['phone', PHONE]] as const) {
  test.describe(`less movement, ${name}`, () => {
    test.use(options);
    test('is finished at once, unpinned, and everything still works', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      await expect(page.locator('html')).toHaveClass(/still.*flat|flat.*still/);
      expect(await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => /three|object/i.test(r.name)).length)).toBe(0); // nothing 3D is even fetched
      for (const h of ['I make every layer.', 'IGRI Season 2', 'Logic', 'Data']) await expect(page.getByRole('heading', { name: h, exact: true }).first()).toBeVisible();
      await page.locator('.step[data-field=kills]').getByRole('button').last().click();
      await expect(page.locator('.sum .total')).toContainText('26');
      await page.getByRole('button', { name: 'Save', exact: true }).click();
      await expect(page.locator('.bd tr[data-team=Charlie] .bd-p')).toHaveText('26');
      await expect(page.locator('.rows tbody tr', { hasText: 'Charlie' }).locator('td').last()).toHaveText('3');
      await expect(page.locator('.copy li.read')).toHaveCount(3);
    });
    test('has no accessibility violations', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/'); await expect(page.locator('html')).toHaveClass(/run/);
      expect(await violations(page)).toEqual([]);
    });
  });
}

test.describe('no JavaScript', () => {
  test.use({ ...DESKTOP, javaScriptEnabled: false });
  test('shows everything and no control that cannot work', async ({ page }) => {
    await page.goto('/');
    for (const h of ['I make every layer.', 'Interface', 'Logic', 'Data', 'Delivery', 'Winter Arc', 'GateGard', 'MedRead']) await expect(page.getByRole('heading', { name: h, exact: true }).first()).toBeVisible();
    await expect(page.locator('.still.letter')).toBeVisible(); await expect(page.locator('.bd tbody tr')).toHaveCount(4);
    await expect(page.locator('.needs-js:visible')).toHaveCount(0);
    await expect(page.getByRole('contentinfo').getByRole('link', { name: 'gmail.com' })).toBeVisible();
  });
});

test('a visitor who blocks site storage still gets a working page', async ({ page }) => {
  await page.addInitScript(() => { for (const name of ['sessionStorage', 'localStorage']) Object.defineProperty(window, name, { get() { throw new DOMException('blocked', 'SecurityError'); } }); });
  await page.setViewportSize(PHONE.viewport);
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/\brun\b/);
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
});
