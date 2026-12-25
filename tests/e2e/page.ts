import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test as base } from '@playwright/test';
import sharp from 'sharp';

export const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } as const;
export const DESKTOP = { viewport: { width: 1440, height: 900 } } as const;

/** Every test also fails on an uncaught error, a blocked style or script, or a missing file. */
export const test = base.extend<{ clean: undefined }>({
  clean: [async ({ page }, use) => {
    const wrong: string[] = [];
    page.on('pageerror', (e) => wrong.push(e.message));
    // A missing file is reported by the line below, with its address. The 404 page is meant to be missing.
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) wrong.push(m.text()); });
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

/** Presses Tab and describes the focused thing if it is off screen or covered. Undefined once the focus has left the page. */
export async function tab(page: Page): Promise<string | null | undefined> {
  await page.keyboard.press('Tab');
  // The page may travel to the place where the focused thing shows. It has a second for that.
  let seen: string | null | undefined;
  for (let i = 0; i < 9; i++) { await page.waitForTimeout(140); seen = await visible(page); if (!seen) break; }
  return seen;
}
function visible(page: Page) {
  return page.evaluate(() => {
    let e = document.activeElement;
    if (!e || e === document.body) return undefined;
    if (e instanceof HTMLInputElement && e.type === 'radio') e = e.labels?.[0] ?? e; // the label is what is seen
    const r = e.getBoundingClientRect(), x = Math.min(innerWidth - 2, Math.max(1, r.left + r.width / 2)), y = Math.min(innerHeight - 2, Math.max(1, r.top + r.height / 2)), hit = document.elementFromPoint(x, y);
    return r.bottom > 0 && r.top < innerHeight && hit && (e.contains(hit) || hit.contains(e)) ? null : `${e.tagName} ${e.textContent.trim().slice(0, 40)} ${Math.round(r.top)}`;
  });
}

/** WCAG luminance of one pixel. */
const light = (d: Buffer, i: number) => [.2126, .7152, .0722].reduce((sum, k, n) => { const c = (d[i + n] ?? 0) / 255; return sum + k * (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); }, 0);
/** Takes the focused thing's picture with and without the focus, and counts the pixels that change by at least 3 to 1, as a share of its outline. */
export async function ring(page: Page): Promise<{ name: string; share: number }> {
  const at = await page.evaluate(() => {
    const e = document.activeElement ?? document.body, shown = e.id === 'pass' ? document.querySelector('.pass-bar i') ?? e : e; // MedRead's slider covers the picture; its handle is what is seen
    const { left, top, right, bottom } = shown.getBoundingClientRect(), x = Math.max(0, left - 14), y = Math.max(0, top - 14);
    return { name: `${e.tagName} ${e.id} ${e.textContent.trim().slice(0, 30)}`, clip: { x, y, width: Math.min(innerWidth, right + 14) - x, height: Math.min(innerHeight, bottom + 14) - y } };
  });
  if (at.clip.width <= 0 || at.clip.height <= 0) return { name: `${at.name} (off the screen)`, share: 0 };
  const shoot = async () => sharp(await page.screenshot({ clip: at.clip, animations: 'disabled' })).removeAlpha().raw().toBuffer();
  const lit = await shoot();
  // The next Tab still goes on from here. The clock button inside a time field cannot be blurred, so there the ring is only read.
  const held = await page.evaluate(() => { const e = document.activeElement; if (e instanceof HTMLElement) e.blur(); return document.activeElement === e && e ? getComputedStyle(e).outlineStyle : ''; });
  if (held) return { name: at.name, share: held === 'solid' ? 1 : 0 };
  const dark = await shoot();
  let changed = 0;
  for (let i = 0; i < lit.length; i += 3) { const a = light(lit, i), b = light(dark, i); if ((Math.max(a, b) + .05) / (Math.min(a, b) + .05) >= 3) changed++; }
  return { name: at.name, share: changed / (2 * (at.clip.width + at.clip.height)) };
}
