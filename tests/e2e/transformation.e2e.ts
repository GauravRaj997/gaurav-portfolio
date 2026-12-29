// The letter becoming its product, on the real homepage: opened, interrupted, reversed, resized, left and returned to.
import { expect, type Page, test } from '@playwright/test';

interface Probe { probe: { object: { state: { wake: number }; plane(): number; project(part: string, x: number, y: number, z?: number): readonly [number, number]; cost(): { geometries: number; textures: number; programs: number } }; state(): { shown: number; target: number } } }
const PRODUCT = { wide: 1.95, tall: 1.7 } as const;
const open = async (page: Page, path = '/?probe') => { await page.goto(path); await page.waitForFunction(() => 'probe' in window, null, { timeout: 30_000 }); };
const to = (page: Page, windows: number) => page.evaluate((w) => { const c = document.querySelector<HTMLElement>('#stage'), p = document.querySelector<HTMLElement>('.pin'); if (c && p) scrollTo({ top: c.offsetTop + w * p.offsetHeight, behavior: 'instant' }); }, windows);
const wake = (page: Page) => page.evaluate(() => (window as unknown as Probe).probe.object.state.wake);
const until = (page: Page, from: number, up = true) => page.waitForFunction(([v, more]) => { const w = (window as unknown as Probe).probe.object.state.wake; return more ? w >= Number(v) : w <= Number(v); }, [from, up] as const, { timeout: 15_000 });
const gap = (page: Page) => page.evaluate(() => {
  const { object } = (window as unknown as Probe).probe, box = document.querySelector('.set canvas')?.getBoundingClientRect(), r = document.querySelector('.page')?.getBoundingClientRect(); if (!box || !r) return 99;
  const a = object.project('face', -1.12, 1.22, object.plane()), b = object.project('face', 1.12, -1.22, object.plane());
  return Math.max(Math.abs(a[0] + box.left - r.left), Math.abs(a[1] + box.top - r.top), Math.abs(b[0] + box.left - r.right), Math.abs(b[1] + box.top - r.bottom));
});
/** Nothing of the machine outside the window. */
const outside = (page: Page) => page.evaluate(() => { const { object } = (window as unknown as Probe).probe, box = document.querySelector('.set canvas')?.getBoundingClientRect(); if (!box) return 99; const pts = [[-1.36, 1.445], [1.36, 1.445], [-1.36, -1.72], [1.36, -1.72]].map(([x = 0, y = 0]) => object.project('face', x, y, 0)); return Math.max(...pts.flatMap(([x, y]) => [-x, x - box.width, -y, y - box.height])); });

const SIZES = [[1280, 720], [1366, 768], [1440, 900], [1536, 864], [1920, 1080], [2560, 1440], [2560, 1080], [1024, 768], [768, 1024], [320, 568], [360, 640], [375, 667], [390, 844], [393, 852], [412, 915], [430, 932]] as const;
for (const [width, height] of SIZES) test(`fits and lands exactly at ${String(width)} by ${String(height)}`, async ({ page }) => {
  await page.setViewportSize({ width, height }); await open(page); await to(page, PRODUCT[width < 900 && height > width ? 'tall' : 'wide']); await until(page, 1);
  expect(await gap(page)).toBeLessThan(1); expect(await outside(page)).toBeLessThanOrEqual(0);
  await page.waitForTimeout(500);
  const hit = await page.evaluate(() => { const plus = document.querySelector<HTMLElement>('.step[data-field=kills] [data-by="1"]'), save = document.querySelector<HTMLElement>('.save'); return [plus, save].map((b) => { const r = b?.getBoundingClientRect(); if (!r || !b) return false; const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return b.contains(at); }); });
  expect(hit).toEqual([true, true]);
  // The words stand clear of the frame.
  expect(await page.evaluate(() => { const { object } = (window as unknown as Probe).probe, box = document.querySelector('.set canvas')?.getBoundingClientRect(), h = document.querySelector('.p-product h2')?.getBoundingClientRect(); if (!box || !h) return false; const [x, y] = object.project('face', 1.36, -1.72, 0); return h.left > x + box.left || h.top > y + box.top; })).toBe(true);
});

test.describe('the opening', () => {
  test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1440, height: 900 }); await open(page); });

  test('one more kill puts Charlie third with 26', async ({ page }) => {
    await to(page, PRODUCT.wide); await until(page, 1);
    await page.click('.step[data-field=kills] [data-by="1"]'); await page.click('.save');
    const row = page.locator('.bd tbody tr[data-team=Charlie]'); await expect(row.locator('.bd-no')).toHaveText('3', { timeout: 12_000 }); await expect(row.locator('.bd-p')).toHaveText('26');
  });
  test('turns round half-way and is the letter again', async ({ page }) => {
    await to(page, PRODUCT.wide); await until(page, .45); await to(page, 1); await page.waitForTimeout(60); const at = await wake(page); expect(at).toBeLessThan(.8); await until(page, 0, false);
    await to(page, PRODUCT.wide); await until(page, 1); expect(await gap(page)).toBeLessThan(1);
  });
  test('never jumps, however fast the reader changes direction', async ({ page }) => {
    await page.evaluate(() => { const w = window as unknown as Probe & { worst: number }; w.worst = 0; let last = w.probe.object.state.wake, then = performance.now(); const look = (now: number) => { const v = w.probe.object.state.wake, ms = Math.min(40, now - then); if (ms > 0) w.worst = Math.max(w.worst, Math.abs(v - last) - (ms + 17) / 900); last = v; then = now; requestAnimationFrame(look); }; requestAnimationFrame(look); });
    for (const w of [1.95, .9, 1.95, 4.1, 1.95, .2, 3.3, .9, 1.95]) { await to(page, w); await page.waitForTimeout(350); }
    await until(page, 1); expect(await page.evaluate(() => (window as unknown as { worst: number }).worst)).toBeLessThan(.02); expect(await gap(page)).toBeLessThan(1);
  });
  test('the plates behind wait for the frame to shut', async ({ page }) => {
    await to(page, 2.65); await until(page, .5); const { shown } = await page.evaluate(() => (window as unknown as Probe).probe.state()); expect(shown).toBeLessThanOrEqual(2.061);
    await until(page, 1); await expect.poll(async () => (await page.evaluate(() => (window as unknown as Probe).probe.state())).shown).toBeGreaterThan(2.9);
  });
  test('a new window size in the middle of the movement', async ({ page }) => {
    await to(page, PRODUCT.wide); await until(page, .4); await page.setViewportSize({ width: 1180, height: 760 }); await until(page, 1); await page.waitForTimeout(300); expect(await gap(page)).toBeLessThan(1); expect(await outside(page)).toBeLessThanOrEqual(0);
    await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(1500); await until(page, 1); expect(await gap(page)).toBeLessThan(1);
  });
  test('ten times open and shut leaves nothing behind', async ({ page }) => {
    const cost = () => page.evaluate(() => (window as unknown as Probe).probe.object.cost());
    await to(page, PRODUCT.wide); await until(page, 1); const { geometries, textures, programs } = await cost();
    for (let i = 0; i < 10; i++) { await to(page, .3); await until(page, 0, false); await to(page, PRODUCT.wide); await until(page, i === 9 ? 1 : .6); }
    expect(await cost()).toMatchObject({ geometries, textures, programs });
  });
  test('left for another page and returned to', async ({ page }) => {
    await to(page, PRODUCT.wide); await until(page, .5); await page.goto('/about'); await page.goBack(); await page.waitForFunction(() => 'probe' in window); await to(page, PRODUCT.wide); await until(page, 1); expect(await gap(page)).toBeLessThan(1);
  });
  test('the buttons exist once, and cannot be pressed before they are lit', async ({ page }) => {
    await expect(page.locator('.save')).toHaveCount(1); await to(page, PRODUCT.wide); await until(page, .4);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('.entry') ?? document.body).pointerEvents)).toBe('none');
  });
});

test('reduced motion: the same product, no machine to wait for', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'reduce' }); await page.goto('/'); await page.locator('.step[data-field=kills] [data-by="1"]').click(); await page.locator('.save').click(); await expect(page.locator('.bd tbody tr[data-team=Charlie] .bd-p')).toHaveText('26'); await page.close();
});
test('the graphics card is taken away half-way: the plain page takes over', async ({ page }) => {
  await open(page); await to(page, PRODUCT.wide); await until(page, .4);
  await page.evaluate(() => { document.querySelector<HTMLCanvasElement>('.set canvas')?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); });
  await expect(page.locator('html')).toHaveClass(/nogl/); await page.locator('.step[data-field=kills] [data-by="1"]').click(); await expect(page.locator('.page')).toBeVisible();
});
test('a phone on its side gets the page without the pinned chapter, and it works', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 }); await page.goto('/'); await page.locator('.step[data-field=kills] [data-by="1"]').click(); await page.locator('.save').click(); await expect(page.locator('.bd tbody tr[data-team=Charlie] .bd-p')).toHaveText('26');
});

test('on every phone the button under the board stands clear of the form', async ({ browser }) => {
  test.setTimeout(90_000);
  for (const [width, height] of [[320, 568], [360, 640], [360, 660], [375, 667], [390, 700], [360, 740], [390, 844]] as const) {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true }), page = await context.newPage(); await page.goto('/?probe'); await page.waitForFunction(() => 'probe' in window); await page.waitForTimeout(400);
    await page.locator('.open-up').click(); await expect(page.locator('.behind')).toHaveClass(/ready/, { timeout: 15_000 }); await page.waitForTimeout(500);
    const button = await page.getByRole('link', { name: 'Read the case study' }).first().boundingBox(), form = await page.locator('.entry').boundingBox(); expect((form?.y ?? 0) - ((button?.y ?? 0) + (button?.height ?? 0)), `${String(width)} by ${String(height)}`).toBeGreaterThan(1); await context.close();
  }
});
