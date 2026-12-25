import { DESKTOP, expect, open, PHONE, ring, test } from './page';

// A ring that a cut corner or a frame clips away is there in the stylesheet and not on the screen. So this looks at the screen.
const ROUTES = ['/', '/work/igri', '/work/winter-arc', '/work/gategard', '/work/medread', '/about', '/contact'];
for (const [name, device] of [['phone', PHONE], ['desktop', DESKTOP]] as const) {
  test.describe(name, () => {
    test.use({ ...device, deviceScaleFactor: 1, contextOptions: { reducedMotion: 'reduce' } });
    for (const path of [...ROUTES, 'the form']) {
      test(`the focus can be seen on every stop of ${path}`, async ({ page }) => {
        test.setTimeout(120_000);
        await page.route('https://challenges.cloudflare.com/**', (route) => route.abort()); // its frame would keep the focus
        await open(page, path === 'the form' ? 'http://127.0.0.1:4333/contact' : path);
        const lifts = page.locator('.lift:visible'), weak: string[] = [];
        for (let round = 0; round <= (await lifts.count() ? 1 : 0); round++) {
          if (round) { await lifts.first().click(); await page.evaluate(() => { scrollTo(0, 0); }); } // once more with a screen lifted
          for (let i = 0; i < 90; i++) {
            await page.keyboard.press('Tab');
            if (await page.evaluate(() => !document.activeElement || document.activeElement === document.body)) break;
            await page.waitForTimeout(40);
            const { name: stop, share } = await ring(page);
            if (process.env['RINGS']) console.log(share.toFixed(2), path, stop);
            if (share < .5) weak.push(`${stop} ${share.toFixed(2)}`);
          }
        }
        expect(weak).toEqual([]);
      });
    }
  });
}

test.describe('the menu', () => {
  test.use({ ...PHONE, deviceScaleFactor: 1, contextOptions: { reducedMotion: 'reduce' } });
  test('shows the focus on each link and on Close', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Menu' }).tap();
    for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); if (await page.evaluate(() => document.activeElement?.closest('.menu a, .menu-close'))) expect((await ring(page)).share).toBeGreaterThan(.2); }
  });
});
