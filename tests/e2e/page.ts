import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test as base } from '@playwright/test';

export const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } as const;
export const DESKTOP = { viewport: { width: 1440, height: 900 } } as const;

/** Every test also fails on an uncaught error, a blocked style or script, or a missing file. */
export const test = base.extend<{ clean: undefined }>({
  clean: [async ({ page }, use) => {
    const wrong: string[] = [];
    page.on('pageerror', (e) => wrong.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400 && r.request().resourceType() !== 'document') wrong.push(`${r.status()} ${r.url()}`); });
    await use(undefined);
    expect(wrong).toEqual([]);
  }, { auto: true }],
});
export { expect };

/** The page with its scripts running and the entrance over. */
export async function open(page: Page, path = '/') {
  await page.addInitScript(() => { sessionStorage.setItem('entered', '1'); });
  await page.goto(path);
  await expect(page.locator('html')).toHaveClass(/\brun\b/);
}
/** Brings something to rest at a share of the window's height, by real scrolling steps. */
export async function bring(page: Page, selector: string, at = .3) {
  for (let i = 0; i < 80; i++) {
    const off = await page.locator(selector).evaluate((e, f) => e.getBoundingClientRect().top - innerHeight * f, at);
    if (Math.abs(off) < 12) break;
    await page.evaluate((d) => { scrollBy(0, d); }, Math.sign(off) * Math.min(Math.abs(off), 500));
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(500);
}
export const top = (page: Page, selector: string) => page.locator(selector).evaluate((e) => Math.round(e.getBoundingClientRect().top));

/** `preload` would make axe download the font stylesheets itself, which the page's own policy refuses. */
export const violations = async (page: Page) => (await new AxeBuilder({ page }).options({ preload: false }).analyze()).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]);
