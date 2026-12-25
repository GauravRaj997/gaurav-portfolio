import { bring, DESKTOP, expect, open, PHONE, tab, test, top, violations } from './page';

test.describe('desktop', () => {
  test.use(DESKTOP);

  test('has its fonts, one heading, and says who he is', async ({ page }) => {
    await open(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName('Gaurav Raj Gurjar');
    await expect(page).toHaveTitle('Gaurav Raj Gurjar, software engineer');
    const loaded = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replaceAll('"', '')); });
    expect(new Set(loaded)).toEqual(new Set(['Clash Display', 'General Sans']));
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

  test('a deep link opens at its section', async ({ page }) => {
    await open(page, '/#gategard');
    await expect.poll(() => top(page, '#gategard').then(Math.abs), { timeout: 6000 }).toBeLessThan(80);
  });

  test('IGRI: a changed result is saved, ranked by the real rule and shown on the screen', async ({ page }) => {
    await open(page);
    await bring(page, '.igri-pin', 0); await page.evaluate(() => { scrollBy(0, innerHeight * .55); });
    await page.locator('.igri .lift').click();
    const plate = page.locator('.igri .under.copper');
    await expect(plate).toBeVisible();
    await expect(page.locator('.igri .shut')).toBeInViewport();
    // Charlie from 4th to 1st, which Bravo holds: refused whole, then Bravo moves and it is accepted.
    for (let i = 0; i < 3; i++) await plate.getByRole('button', { name: 'Charlie, place, minus one' }).click();
    await plate.getByRole('button', { name: 'Save result' }).click();
    await expect(plate.locator('.rule')).toHaveText('Two teams have the same placement; nothing saved.');
    for (let i = 0; i < 3; i++) await plate.getByRole('button', { name: 'Bravo, place, plus one' }).click();
    await plate.getByRole('button', { name: 'Save result' }).click();
    await expect(plate.locator('[role=status]')).toContainText('Saved.');
    await expect(page.locator('.igri .fresh')).toBeVisible();
    await expect(page.locator('.igri .lid > .fresh .note')).toHaveText('Recalculated here with sample data');
    await page.keyboard.press('Escape');
    await expect(page.locator('.igri .lift')).toBeFocused();
    await expect(page.locator('.igri .lid img')).toHaveAttribute('alt', /recalculated here with sample data/);
  });

  test('GateGard: the tie, the empty case and the unsure case are the program\'s own answers', async ({ page }) => {
    await open(page);
    await bring(page, '.guard-gate', .28);
    await page.locator('.guard .lift').click();
    const answer = page.locator('.judge-out'), sure = page.getByRole('slider', { name: /How sure the camera is/ });
    await expect(answer).toContainText('Denied'); await expect(answer).toContainText('No bicycles on the walkway');
    await page.getByRole('switch', { name: 'On the walkway' }).click();
    await expect(answer).toContainText('Allowed');
    await sure.fill('55'); await expect(answer).toContainText('No rule');
    await sure.fill('45'); await expect(answer).toContainText('Not sure'); await expect(answer).toContainText('0.45 is below threshold 0.50');
    await page.locator('#bar-guard').getByRole('button', { name: 'Data' }).click();
    await expect(page.locator('.guard .under.steel')).toBeVisible();
    await page.locator('#bar-guard .shut').click();
    await expect(page.locator('.guard-gate .lift')).toBeFocused();
  });

  test('Winter Arc and MedRead run their own rules', async ({ page }) => {
    await open(page);
    await bring(page, '.day', .3);
    await page.getByLabel('Wake').fill('06:00');
    await expect(page.locator('.day-out li').first()).toHaveText('06:00Wake up');
    await expect(page.locator('.day-out li')).toHaveCount(14);
    await bring(page, '.gate', .3);
    await page.getByRole('slider', { name: 'Reading confidence' }).fill('74');
    await expect(page.locator('.verdict')).toHaveText('Too unclear. It goes to a person first.');
    await page.getByRole('slider', { name: 'Reading confidence' }).fill('75');
    await expect(page.locator('.verdict')).toHaveText('Clear enough. The typed copy is released.');
  });

  test('one click: pressed early it brings the chapter into place first, and scrolling away ends it', async ({ page }) => {
    await open(page);
    await expect(page.locator('html')).toHaveClass(/\bgl\b/, { timeout: 15_000 });
    await bring(page, '#layers', .1);
    await page.getByRole('button', { name: 'Follow one click' }).click();
    await expect(page.locator('#layers')).toHaveClass(/tripping/, { timeout: 5000 });
    await expect(page.locator('.hop').first()).toHaveText('In IGRI, an admin saves a match result.');
    await page.locator('.trip').getByRole('button', { name: 'Next' }).click();
    await expect(page.locator('.plates li.here h3')).toHaveText('Logic');
    await page.mouse.move(700, 400); await page.mouse.wheel(0, 300);
    await expect(page.locator('#layers')).not.toHaveClass(/tripping/);
    await expect(page.locator('.trip').getByRole('button', { name: 'Next' })).toBeHidden();
  });

  test('tabbing never lands on something that cannot be seen', async ({ page }) => {
    test.setTimeout(90_000);
    await open(page);
    const lost: string[] = [];
    for (let i = 0; i < 70; i++) { const bad = await tab(page); if (bad) lost.push(bad); }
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
    await menu.getByRole('link', { name: 'Layers' }).tap();
    await expect(menu).toBeHidden();
    await expect.poll(() => top(page, '#layers').then(Math.abs), { timeout: 5000 }).toBeLessThan(8);
  });

  test('a swipe over a screen scrolls the page and never lifts it; a tap does', async ({ page }) => {
    await open(page);
    await bring(page, '.guard-gate', .2);
    const client = await page.context().newCDPSession(page), before = await page.evaluate(() => scrollY);
    await client.send('Input.synthesizeScrollGesture', { x: 200, y: 600, yDistance: -200, speed: 900 });
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before + 100);
    await expect(page.locator('.guard-gate')).not.toHaveClass(/open/);
    await bring(page, '.guard-gate', .2);
    await page.locator('.guard .lift').tap();
    await expect(page.locator('.judge-out')).toBeVisible();
    await expect(page.locator('#bar-guard .shut')).toBeInViewport({ ratio: 1 });
  });

  test('turning the device keeps what was saved', async ({ page }) => {
    await open(page);
    await bring(page, '.igri-pin', 0); await page.evaluate(() => { scrollBy(0, innerHeight * .45); }); await page.waitForTimeout(700);
    await page.locator('.igri .lift').tap(); await page.waitForTimeout(1400);
    const plate = page.locator('.igri .under.copper');
    await plate.getByRole('button', { name: /^Charlie, kills, plus one/ }).tap();
    await plate.getByRole('button', { name: 'Save result' }).tap();
    await expect(plate.locator('[role=status]')).toContainText('Saved.');
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(page.locator('html')).toHaveClass(/\bflat\b/);
    await expect(page.locator('.igri .fresh')).toBeVisible();
    await expect(page.locator('.igri .under')).toHaveCount(2);
  });
});

for (const [name, width, height] of [['320', 320, 568], ['383', 383, 651], ['390', 390, 844], ['landscape', 844, 390], ['tablet', 768, 1024], ['small laptop', 1024, 768], ['laptop', 1366, 768], ['desktop', 1440, 900], ['wide', 1920, 1080]] as const) {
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
      await expect(page.locator('html')).toHaveClass(/still/);
      await expect(page.locator('canvas')).toHaveCSS('opacity', '0');
      const apart = page.getByRole('button', { name: 'Pull the G apart' });
      await apart.click(); await expect(page.locator('.hero .lit')).toHaveAttribute('src', /hero-apart/);
      await page.getByRole('button', { name: 'Follow one click' }).click();
      await expect(page.locator('.trip-say')).toContainText('an admin saves a match result');
      await page.locator('.guard .lift').scrollIntoViewIfNeeded(); await page.locator('.guard .lift').click();
      await expect(page.locator('.judge-out')).toBeVisible();
    });
    test('has no accessibility violations, open or closed', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/'); await expect(page.locator('html')).toHaveClass(/run/);
      expect(await violations(page)).toEqual([]);
      for (const lift of await page.locator('.lift').all()) if (await lift.isVisible()) await lift.click();
      expect(await violations(page)).toEqual([]);
    });
  });
}

test.describe('no JavaScript', () => {
  test.use({ ...DESKTOP, javaScriptEnabled: false });
  test('shows everything and no control that cannot work', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'I make every layer.' })).toBeVisible();
    await expect(page.locator('.hero .lit')).toBeVisible();
    for (const h of ['Interface', 'Logic', 'Data', 'Delivery']) await expect(page.getByRole('heading', { name: h, exact: true })).toBeVisible();
    await expect(page.locator('.needs-js:visible')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Email' }).first()).toBeVisible();
  });
});

test('without WebGL the rendered still stays, with its captions', async ({ page }) => {
  await page.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await page.setViewportSize(DESKTOP.viewport);
  page.removeAllListeners('console'); // three.js reports the missing context itself
  await open(page);
  await expect(page.locator('html')).toHaveClass(/nogl/, { timeout: 15_000 });
  await expect(page.locator('.pull')).toBeHidden();
  await expect(page.locator('.hero .lit')).toBeVisible();
  await bring(page, '#layers', -.5);
  await expect(page.locator('.poster-open img')).toBeVisible();
});

test('a visitor who blocks site storage still gets a working page', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } }); });
  await page.setViewportSize(PHONE.viewport);
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/\brun\b/);
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
});

test('the light over MedRead can be dragged by its handle', async ({ page }) => {
  await page.setViewportSize(DESKTOP.viewport);
  await open(page);
  await bring(page, '.pass', .1);
  const box = await page.locator('.pass-bar i').boundingBox();
  if (!box) throw new Error('no handle');
  const x = box.x + box.width / 2, y = box.y + box.height / 2, before = Number(await page.locator('#pass').inputValue());
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 300, y, { steps: 6 }); await page.mouse.up();
  expect(Number(await page.locator('#pass').inputValue())).toBeLessThan(before - 10);
});

test('one broken scene does not take the menu along', async ({ page }) => {
  const errors: string[] = [];
  page.removeAllListeners('pageerror'); page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { addEventListener('DOMContentLoaded', () => { document.querySelector('.guard-gate')?.remove(); }); });
  await page.setViewportSize(PHONE.viewport);
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/\brun\b/);
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
  expect(errors.join()).toContain('.guard-gate');
});

test('losing the graphics card puts the still back and the controls away', async ({ page }) => {
  await page.setViewportSize(DESKTOP.viewport);
  await open(page);
  await expect(page.locator('html')).toHaveClass(/\bgl\b/, { timeout: 15_000 });
  await page.evaluate(() => { document.querySelector<HTMLCanvasElement>('.set canvas')?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); });
  await expect(page.locator('html')).toHaveClass(/\bnogl\b/);
  await expect(page.locator('.pull')).toBeHidden();
  await expect(page.locator('.hero .lit')).toBeVisible();
});

test('with less movement, a new layout starts with the finished picture and its label', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize(DESKTOP.viewport);
  await page.goto('/'); await expect(page.locator('html')).toHaveClass(/\brun\b/);
  await page.getByRole('button', { name: 'Pull the G apart' }).click();
  await expect(page.locator('.hero .lit')).toHaveAttribute('src', /hero-apart/);
  await page.setViewportSize(PHONE.viewport);
  await expect(page.locator('.hero .lit')).not.toHaveAttribute('src', /hero-apart/);
  await expect(page.getByRole('button', { name: 'Pull the G apart' })).toHaveAttribute('aria-pressed', 'false');
});
