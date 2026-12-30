import { bring, DESKTOP, expect, open, PHONE, tab, test, violations } from './page';

const WORK = ['igri', 'winter-arc', 'gategard', 'medread'] as const;
const ROUTES = [...WORK.map((id) => `/work/${id}`), '/about', '/contact'];
const y = 'scrollY';

test.describe('desktop', () => {
  test.use(DESKTOP);

  test('every project page has all its parts, its pictures and its neighbours', async ({ page }) => {
    for (const [i, id] of WORK.entries()) {
      await open(page, `/work/${id}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      for (const part of ['The problem', 'What I made', 'What it does not do']) await expect(page.getByRole('heading', { name: part }), id).toHaveCount(1);
      for (const part of ['.chose h2', '.proof h2']) await expect(page.locator(part).first(), id).toBeAttached(); // each project has its own words for these
      await expect(page.locator('.stack li, .in-layers li')).toHaveCount(4);
      await expect(page.locator('.way li')).toHaveCount({ gategard: 5, medread: 6 }[id as string] ?? 0);
      expect(await page.locator('.picture').count()).toBeGreaterThanOrEqual(4);
      await expect(page.locator('.next')).toHaveAttribute('href', `/work/${WORK[(i + 1) % 4] ?? ''}`);
      await expect(page.locator('.rail [aria-current=page]')).toHaveText('Work');
      // Only GateGard's own page needs the graphics library: its yard stands in the opening.
      if (id !== 'gategard') expect(await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => /three|object/.test(r.name)).length)).toBe(0);
    }
  });

  test('links that do not exist are said in words', async ({ page }) => {
    await open(page, '/work/gategard');
    await expect(page.locator('.facts a')).toHaveCount(0);
    await expect(page.locator('.facts')).toContainText('The source is private');
    await open(page, '/work/igri');
    await expect(page.locator('.facts')).toContainText('It is not online now');
    // Every project's source is private and none is live (Brain.md, 2026-12-26): no page may send somebody to a dead address.
    for (const path of ['/', '/work/igri', '/work/winter-arc', '/work/gategard', '/work/medread', '/about', '/contact']) {
      await open(page, path);
      expect(await page.locator('a[href*="github.com/GauravRaj997/"], a[href*="vercel.app"]').count(), path).toBe(0);
      expect(await page.content(), path).not.toMatch(/View the source|live site|source is public/);
    }
  });

  test('a check that passed in part does not get a plain tick', async ({ page }) => {
    await open(page, '/work/gategard');
    await expect(page.locator('.checked li.partly')).toHaveText(/^Partly: .*222 of 224 tests/);
    await expect(page.locator('.checked li')).toHaveCount(2);
  });

  test('IGRI: the board, the sum and the rows agree, and only one of the two ways to swap works', async ({ page }) => {
    await open(page, '/work/igri');
    await page.getByRole('button', { name: 'More kills' }).click();
    await expect(page.locator('.sum .total')).toContainText('26'); await expect(page.locator('.bd tr[data-team=Charlie] .bd-p')).toHaveText('25'); // not saved yet
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.locator('.bd tr[data-team=Charlie] .bd-p')).toHaveText('26'); await expect(page.locator('.bd-no').nth(2)).toHaveText('3');
    await expect(page.locator('.bd tbody tr').nth(2)).toContainText('Team Charlie'); // past Delta
    await expect(page.locator('.rows tbody tr').last()).toContainText('3');
    const swap = page.locator('.swap'), above = () => page.evaluate(() => { const [a, b] = [...document.querySelectorAll('.tile')].map((t) => t.getBoundingClientRect().top); return (a ?? 0) < (b ?? 0) ? 'Bravo' : 'Alpha'; });
    await page.getByRole('button', { name: 'Save one team at a time' }).click();
    await expect(swap.locator('.said')).toContainText('The database refuses it'); await page.waitForTimeout(1200); expect(await above()).toBe('Bravo');
    await page.getByRole('button', { name: 'Save as one step' }).click();
    await expect(swap.locator('.said')).toContainText('as one step', { timeout: 6000 }); await page.waitForTimeout(600); expect(await above()).toBe('Alpha');
  });

  test('Winter Arc: by the clock the day starts with sleep, from waking it ends with it', async ({ page }) => {
    await open(page, '/work/winter-arc');
    const list = page.locator('.midnight li');
    await expect(list.last()).toHaveText(/00:15\s*Sleep/);
    await page.getByRole('radio', { name: 'Sort by the clock' }).check({ force: true });
    await expect(list.nth(1)).toHaveText(/00:15\s*Sleep/); await expect(list.last()).toHaveText(/21:45/);
    await page.getByRole('radio', { name: 'Sort from waking' }).check({ force: true });
    await expect(list.first()).toHaveText(/05:15/);
  });

  test('MedRead: each photo stops at the check it fails', async ({ page }) => {
    await open(page, '/work/medread');
    const said = page.locator('.checks .said'), stops = page.locator('.run-of > .check, .run-of > .out');
    for (const [photo, words, stop] of [['Smudged prescription', 'only 62% sure', 2], ['Shopping list', 'nothing in it looks like a prescription', 1], ['Blank page', 'no text to read', 0], ['Clear prescription', 'The typed copy is made', 3]] as const) {
      await page.getByRole('radio', { name: photo }).check({ force: true });
      await expect(said).toContainText(words, { timeout: 6000 });
      await expect(stops.nth(stop)).toHaveAttribute('data-is', stop === 3 ? 'passed' : 'failed');
    }
  });

  for (const id of WORK) test(`${id}: from the homepage to the project and back, the product travels and the place is kept`, async ({ page }) => {
    await page.addInitScript(() => {
      addEventListener('pagereveal', (e) => {
        void e.viewTransition?.ready.then(() => { document.documentElement.dataset['moved'] = document.getAnimations().map((a) => (a.effect instanceof KeyframeEffect ? a.effect.pseudoElement : '')).join(); });
      });
    });
    await open(page);
    if (id === 'igri') { await expect(page.locator('html')).toHaveClass(/\bgl\b/, { timeout: 20_000 }); await page.evaluate(() => { scrollTo(0, innerHeight * 2); }); await expect(page.locator('.behind')).toHaveClass(/ready/); }
    else await bring(page, { 'winter-arc': '.dial', gategard: '.camera', medread: '.sheet' }[id], .3);
    const before = await page.evaluate(y);
    await page.locator(`a[href="/work/${id}"]`).first().evaluate((a: HTMLElement) => { a.click(); });
    await expect(page).toHaveURL(new RegExp(`/work/${id}$`));
    await expect(page.locator('html')).toHaveAttribute('data-moved', /view-transition-group\(screen\)/);
    await expect(page.locator('html')).toHaveClass(/\brun\b/);
    await expect(page.locator('.opening h1')).toBeInViewport();
    await page.goBack();
    await expect(page.locator('html')).toHaveClass(/\brun\b/);
    await expect.poll(() => page.evaluate(y).then((now) => Math.abs(Number(now) - Number(before)))).toBeLessThan(60);
    await page.goForward();
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
  });

  test('about: his own words, every version of this site, and a list built from the projects', async ({ page }) => {
    await open(page, '/about');
    await expect(page.locator('.who')).toContainText('a fan website for SoulCity');
    await expect(page.locator('.moments li')).toHaveCount(3);
    const pick = page.getByRole('group', { name: 'Version of this site' }).getByRole('button'), shown = page.locator('.proofs figure:visible');
    await expect(pick).toHaveCount(8); await expect(shown).toHaveCount(1); await expect(shown).toContainText('V3.5');
    await pick.first().click(); await expect(pick.first()).toHaveAttribute('aria-pressed', 'true'); await expect(shown).toHaveCount(1); await expect(shown).toContainText('V1');
    await page.getByRole('link', { name: 'Enlarge V1' }).click(); await expect(page.getByRole('dialog')).toBeVisible(); await page.keyboard.press('Escape'); await expect(page.getByRole('dialog')).toBeHidden(); await expect(page.getByRole('link', { name: 'Enlarge V1' })).toBeFocused();
    for (const name of ['V2', 'V3', 'V3.1', 'V3.2', 'V3.3', 'V3.4', 'V3.5']) { await page.getByRole('button', { name, exact: true }).click(); await expect(shown).toHaveCount(1); await expect.poll(() => shown.locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth), name).toBeGreaterThan(300); }
    for (const [i, id] of WORK.entries()) await expect(page.locator('.unlike a').nth(i)).toHaveAttribute('href', `/work/${id}`);
    await expect(page.locator('.parts-text')).toContainText('Claude and ChatGPT'); // he does not want it hidden (Brain.md, 2026-12-29)
    await page.getByRole('link', { name: "Try the swap on IGRI's page" }).click(); await expect(page.locator('#swap-h')).toBeInViewport(); await open(page, '/about');
    await page.getByText('Explore the tools by project').click();
    await expect(page.getByRole('row', { name: /^TypeScript/ }).getByText('Used')).toHaveCount(3);
    await expect(page.locator('.plaque')).toContainText('MCA, IGNOU, Delhi');
    await expect(page.locator('.plaque')).toContainText('Finished in July 2026');
  });

  test('contact without a key is built around the address and offers no form', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page, '/contact');
    await expect(page.locator('form')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Write an email' })).toHaveAttribute('href', 'mailto:gauravrajgurjar38@gmail.com');
    await expect(page.getByRole('link', { name: 'LinkedIn' }).first()).toHaveAttribute('href', 'https://www.linkedin.com/in/gauravraj-gurjar/');
    await page.getByRole('button', { name: 'Copy the address' }).click();
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('gauravrajgurjar38@gmail.com');
  });

  test('404 says so and offers the work', async ({ page }) => {
    const answer = await page.request.get('/no/such/page');
    expect(answer.status()).toBe(404);
    expect(await answer.text()).toContain('noindex');
    await page.goto('/404');
    await expect(page.getByRole('navigation', { name: 'Projects' }).getByRole('link')).toHaveCount(4);
    await page.getByRole('link', { name: 'Go to the homepage' }).click();
    await expect(page).toHaveURL(/:\d+\/$/);
  });

  test('tabbing never lands on something that cannot be seen', async ({ page }) => {
    test.setTimeout(120_000);
    const lost: string[] = [];
    for (const path of ROUTES) {
      await open(page, path);
      for (let i = 0; i < 70; i++) { const bad = await tab(page); if (bad === undefined) break; if (bad) lost.push(`${path} ${bad}`); }
    }
    expect(lost).toEqual([]);
  });

  test('robots.txt and structured data are there', async ({ page }) => {
    expect(await (await page.request.get('/robots.txt')).text()).toContain('Sitemap: ');
    await open(page, '/work/medread');
    const facts: unknown = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText());
    expect(facts).toMatchObject({ '@type': 'CreativeWork', name: 'MedRead' });
  });
});

for (const [name, device] of [['phone', PHONE], ['desktop', DESKTOP]] as const) {
  test.describe(`reduced motion, ${name}`, () => {
    test.use({ ...device, contextOptions: { reducedMotion: 'reduce' } });
    test('every page is finished at once, with no accessibility violations', async ({ page }) => {
      test.setTimeout(120_000);
      for (const path of [...ROUTES, '/404']) {
        await open(page, path);
        await expect(page.locator('html')).toHaveClass(/\bstill\b/);
        for (const heading of await page.locator('h1, h2:not(.vh), h3').all()) expect(await heading.evaluate((e) => getComputedStyle(e).clipPath)).toBe('none');
        expect(await violations(page), path).toEqual([]);
      }
    });
  });
}

for (const [width, height] of [[320, 568], [360, 640], [375, 667], [390, 844], [412, 915], [430, 932], [667, 375], [720, 450], [768, 1024], [820, 1180], [1024, 768], [1280, 720], [1366, 640], [1440, 900], [1536, 864], [1920, 1080], [2560, 1080]] as const) {
  test(`nothing runs past the side at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const path of [...ROUTES, '/404']) {
      await open(page, path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
    }
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('every page shows its content and no control that cannot work', async ({ page }) => {
    for (const path of [...ROUTES, '/404']) {
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('main input:visible, main button:not([disabled]):visible')).toHaveCount(0);
    }
    await page.goto('/about'); await expect(page.locator('.proofs figure:visible')).toHaveCount(8); // nothing to choose with, so all are there
  });
});
