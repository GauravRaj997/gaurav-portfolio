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
      await expect(page.getByRole('heading', { level: 2 })).toHaveText(['The problem', 'What I made', 'How it is built', 'What was hard', 'What I chose', 'What I checked', 'What it does not do']);
      await expect(page.locator('.stack li, .in-layers li')).toHaveCount(4);
      await expect(page.locator('.way li')).toHaveCount({ gategard: 5, medread: 6 }[id as string] ?? 0);
      await expect(page.locator('.story')).toHaveCount(3);
      expect(await page.locator('.picture').count()).toBeGreaterThanOrEqual(3);
      await expect(page.locator('.next')).toHaveAttribute('href', `/work/${WORK[(i + 1) % 4] ?? ''}`);
      await expect(page.locator('.rail [aria-current=page]')).toHaveText('Work');
      expect(await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => /three|object/.test(r.name)).length)).toBe(0);
    }
  });

  test('links that do not exist are said in words', async ({ page }) => {
    await open(page, '/work/gategard');
    await expect(page.locator('.op-links')).toHaveCount(0);
    await expect(page.locator('.op-facts')).toContainText('The source is private');
    await open(page, '/work/igri');
    await expect(page.locator('.op-links a')).toHaveAttribute('href', 'https://igri-five.vercel.app');
    await expect(page.locator('.op-links a')).toHaveCount(1);
  });

  test('a check that passed in part does not get a plain tick', async ({ page }) => {
    await open(page, '/work/gategard');
    await expect(page.locator('.checked li.partly')).toHaveText(/^Partly: .*222 of 224 tests/);
    await expect(page.locator('.checked li')).toHaveCount(2);
  });

  test('an open plate has the page to itself, for the keyboard too', async ({ page }) => {
    await open(page, '/work/winter-arc');
    await page.locator('.opening .lift').click(); await page.waitForTimeout(1300);
    await expect(page.getByRole('link', { name: 'View the source' })).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('link', { name: 'View the source' })).toBeVisible();
  });

  for (const id of WORK) {
    test(`${id}: the screen lifts by click and by keyboard, and the focus comes back`, async ({ page }) => {
      await open(page, `/work/${id}`);
      const host = page.locator('.op-side [data-bar="#bar"]'), lift = host.locator('.lift');
      await lift.click();
      await expect(host).toHaveClass(/\bopen\b/);
      await expect(host.locator('.under.copper')).toBeVisible();
      await expect(page.locator('#bar .shut')).toBeInViewport();
      await page.waitForTimeout(1300);
      await page.keyboard.press('Escape');
      await expect(host).not.toHaveClass(/\bopen\b/);
      await expect(lift).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(host).toHaveClass(/\bopen\b/);
    });
  }

  test('the rules on the project pages are live', async ({ page }) => {
    await open(page, '/work/winter-arc');
    await expect(page.locator('.day-out li').last()).toHaveText(/00:15\s*Sleep/);
    await page.getByLabel('Wake').fill('06:00');
    await expect(page.locator('.day-out li').first()).toHaveText(/06:00/);
    await open(page, '/work/medread');
    await page.locator('#conf').fill('60');
    await expect(page.locator('.verdict')).toHaveText('Too unclear. It goes to a person first.');
    await open(page, '/work/gategard');
    await page.locator('.opening .lift').click();
    await expect(page.locator('.opening .under.copper')).toContainText('Denied');
  });

  test('from the homepage to a project and back: the screen travels and the place is kept', async ({ page }) => {
    await page.addInitScript(() => {
      addEventListener('pagereveal', (e) => {
        void e.viewTransition?.ready.then(() => { document.documentElement.dataset['moved'] = document.getAnimations().map((a) => (a.effect instanceof KeyframeEffect ? a.effect.pseudoElement : '')).join(); });
      });
    });
    await open(page);
    await bring(page, '.guard-gate', .25);
    const before = await page.evaluate(y);
    await page.locator('#gategard').getByRole('link', { name: 'Read the case study' }).click();
    await expect(page).toHaveURL(/\/work\/gategard$/);
    await expect(page.locator('html')).toHaveAttribute('data-moved', /view-transition-group\(screen\)/);
    await expect(page.locator('html')).toHaveClass(/\brun\b/);
    await expect(page.locator('.opening h1')).toBeInViewport();
    await page.goBack();
    await expect(page.locator('html')).toHaveClass(/\brun\b/);
    await expect.poll(() => page.evaluate(y)).toBeGreaterThan(Number(before) - 60);
    await expect.poll(() => page.evaluate(y)).toBeLessThan(Number(before) + 60);
    await page.goForward();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('GateGard');
  });

  test('about: four claims, each beside a screen, and a list built from the projects', async ({ page }) => {
    await open(page, '/about');
    await expect(page.locator('.habit')).toHaveCount(4);
    await expect(page.locator('.habit img')).toHaveCount(4);
    await expect(page.getByRole('row', { name: /^TypeScript/ }).getByText('Used')).toHaveCount(3);
    await expect(page.locator('.plaque')).toContainText('MCA, IGNOU, Delhi');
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
    test.setTimeout(90_000);
    const lost: string[] = [];
    for (const path of ROUTES) {
      await open(page, path);
      for (let i = 0; i < 60; i++) { const bad = await tab(page); if (bad === undefined) break; if (bad) lost.push(`${path} ${bad}`); }
    }
    expect(lost).toEqual([]);
  });

  test('robots.txt and structured data are there', async ({ page }) => {
    expect(await (await page.request.get('/robots.txt')).text()).toContain('Sitemap: ');
    await open(page, '/work/medread');
    const facts: unknown = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText());
    expect(facts).toMatchObject({ '@type': 'SoftwareSourceCode', name: 'MedRead', codeRepository: 'https://github.com/GauravRaj997/medread' });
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

for (const [width, height] of [[320, 800], [375, 800], [390, 800], [667, 375], [720, 450], [768, 800], [1024, 800], [1366, 640], [1440, 800], [1920, 800]] as const) {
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
      await expect(page.locator('main button:visible, main input:visible')).toHaveCount(0);
    }
  });
});
