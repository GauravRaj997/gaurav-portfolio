import sharp from 'sharp';
import { DESKTOP, expect, open, PHONE, test, violations } from './page';

// What V3.1 added: the yard, the score that is not saved yet, the rules he crossed out, and the last frame.
const NOGL = () => { const get = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) => unknown; Object.assign(HTMLCanvasElement.prototype, { getContext(this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return kind.startsWith('webgl') ? null : get.call(this, kind, ...rest); } }); };
/** How far each gate is open, 0 to 1, and how deep each piece stands: below -.6 it is through. */
const yard = (page: import('@playwright/test').Page) => page.evaluate(() => { const { gates, pieces } = (window as unknown as { yard: { world: { gates: Record<'walkway' | 'lane' | 'service', number>; pieces: Record<string, { z: number }> } } }).yard.world; return { ...gates, truck: pieces['truck']?.z ?? 0, person: pieces['person']?.z ?? 0, dog: pieces['dog']?.z ?? 0 }; });
const at = (selector: string, share: number) => ({ selector, share });
const go = (page: import('@playwright/test').Page, { selector, share }: ReturnType<typeof at>) => page.evaluate(({ selector, share }) => { const r = document.querySelector(selector)?.getBoundingClientRect(); if (r) scrollTo(0, r.top + scrollY - innerHeight * share); }, { selector, share });

for (const [name, device] of [['desktop', DESKTOP], ['phone', PHONE]] as const) test.describe(name, () => {
  test.use(device);
  test('the yard: the answer comes when the piece stands there, and only an allow opens the gate', async ({ page }) => {
    await open(page, '/?probe'); await go(page, at('.camera', .1));
    const tool = page.locator('.gate-tool'), pick = (label: string) => page.locator('.ask label', { hasText: label }).click();
    await expect(tool).toHaveClass(/live/, { timeout: 20_000 }); await expect(tool).toHaveAttribute('data-outcome', 'DENIED'); await expect(page.locator('.outcome')).toHaveText('Denied');
    expect((await yard(page)).walkway).toBe(0);
    await pick('Van'); await expect(tool).toHaveClass(/waiting/); expect((await yard(page)).lane).toBe(0); // nothing is said, and nothing opens, before it stands there
    await expect(page.getByRole('radio', { name: 'Vehicle lane' })).toBeChecked(); // it turns up where vans do
    await expect(tool).toHaveAttribute('data-outcome', 'ALLOWED'); await expect(page.locator('.reason')).toHaveText('The camera knows no vans and says truck. Authorized object permitted: Allow vans in the lane. The gate opens.');
    await expect.poll(async () => (await yard(page)).truck).toBeLessThan(-.6);
    await pick('Walkway'); await expect(tool).toHaveAttribute('data-outcome', 'UNKNOWN'); await expect(tool).not.toHaveClass(/waiting/); await page.waitForTimeout(1500);
    const refused = await yard(page); expect([refused.walkway, refused.lane, refused.service]).toEqual([0, 0, 0]); expect(refused.truck).toBeGreaterThan(0);
    await pick('Person'); await pick('Service door'); await expect(tool).toHaveAttribute('data-outcome', 'ALLOWED');
    for (const label of ['Dog', 'Van', 'Bag', 'Bicycle', 'Dog', 'Person', 'Bicycle']) await pick(label); // faster than anything can be put down
    await expect(tool).toHaveAttribute('data-outcome', 'DENIED'); await expect(tool).not.toHaveClass(/waiting/); await expect(page.locator('.reason')).toContainText('No bicycles on the walkway');
    expect(await violations(page)).toEqual([]);
  });
  test('the yard answers although it is out of sight', async ({ page }) => {
    await open(page); await go(page, at('.camera', .1)); await expect(page.locator('.gate-tool')).toHaveClass(/live/, { timeout: 20_000 });
    await go(page, at('.camera', 2.2)); await page.evaluate(() => { document.querySelector<HTMLInputElement>('.ask input[value=truck]')?.click(); });
    await expect(page.locator('.gate-tool')).toHaveAttribute('data-outcome', 'ALLOWED'); await expect(page.locator('.gate-tool')).not.toHaveClass(/waiting/);
  });
  test('without a graphics card the yard is a drawing that gives the same answers', async ({ page }) => {
    await page.addInitScript(NOGL); await open(page); await go(page, at('.camera', .1));
    const tool = page.locator('.gate-tool'); await expect(tool).toHaveClass(/drawn/); await expect(page.locator('.camera svg')).toBeVisible();
    await page.locator('.ask label', { hasText: 'Van' }).click(); await expect(tool).toHaveAttribute('data-outcome', 'ALLOWED'); await expect(page.locator('.gateway')).toHaveAttribute('data-outcome', 'ALLOWED');
  });
  test('what he crossed out is struck out, and can be read', async ({ page }) => {
    await open(page); await go(page, at('.crossed', .2)); const rows = page.locator('.crossed li'); await expect(rows).toHaveCount(4);
    await expect.poll(() => rows.first().locator('del').evaluate((e) => getComputedStyle(e).getPropertyValue('--cut'))).toBe('100%');
    await expect(rows.first().locator('ins')).toHaveText('Refuse it, and say why.'); await expect(rows.first().getByRole('link')).toHaveAttribute('href', '/work/igri');
  });
  test('the last frame: no word lies on the letter, and writing to him is one step away', async ({ page }) => {
    await open(page); await expect(page.locator('html')).toHaveClass(/\bgl\b/, { timeout: 20_000 });
    await page.evaluate(() => { scrollTo(0, document.documentElement.scrollHeight); }); await expect(page.locator('.foot-set canvas')).toBeAttached(); await page.waitForTimeout(2600);
    await expect(page.locator('.foot').getByRole('link', { name: 'Write to Gaurav' })).toBeInViewport();
    /** The canvas is transparent where there is no letter: light pixels under a word would be metal. */
    const boxes = await page.evaluate(() => [...document.querySelectorAll('.foot-ask, .foot-links a, .foot nav a')].map((e) => {
      // The lines are blocks as wide as the column; only the letters themselves count.
      const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), all: DOMRect[] = []; while (walk.nextNode()) { const r = document.createRange(); r.selectNodeContents(walk.currentNode); all.push(...r.getClientRects()); }
      const x = Math.min(...all.map((r) => r.left)), y = Math.min(...all.map((r) => r.top)); return { word: e.textContent, box: { x, y, width: Math.max(...all.map((r) => r.right)) - x, height: Math.max(...all.map((r) => r.bottom)) - y } };
    }));
    await page.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('.foot-say, .foot-links, .foot nav')) e.style.visibility = 'hidden'; });
    const light = async (clip: { x: number; y: number; width: number; height: number }) => page.evaluate(async (data) => {
      const image = new Image(); image.src = `data:image/png;base64,${data}`; await image.decode(); const c = document.createElement('canvas'); c.width = image.width; c.height = image.height; const x = c.getContext('2d'); if (!x) return 255;
      x.drawImage(image, 0, 0); const p = x.getImageData(0, 0, c.width, c.height).data; let most = 0; for (let i = 0; i < p.length; i += 4) most = Math.max(most, p[i] ?? 0); return most;
    }, (await page.screenshot({ clip })).toString('base64'));
    const { width = 0, height = 0 } = page.viewportSize() ?? {};
    for (const { word, box } of boxes) expect(await light(box), word).toBeLessThan(90);
    expect(await light({ x: width * .5, y: height * .55, width: width * .45, height: height * .25 })).toBeGreaterThan(150); // and the letter is really there
  });
  test('a score that is not saved shows both numbers, and says what it is', async ({ page }) => {
    await open(page, '/work/igri'); const points = page.locator('.bd tr[data-team=Charlie] .bd-p'), state = page.locator('.entry-state');
    await page.getByRole('button', { name: 'More kills' }).click(); await expect(points).toHaveText('25'); await expect(points).toHaveAttribute('data-next', '26'); await expect(state).toHaveText('Not saved yet');
    await page.getByRole('button', { name: 'Fewer kills' }).click(); await expect(points).not.toHaveAttribute('data-next'); await expect(state).toHaveText('');
    await page.getByRole('button', { name: 'More kills' }).click(); const save = page.getByRole('button', { name: 'Save', exact: true }); await save.click(); await save.click(); await save.click();
    await page.getByRole('button', { name: 'More kills' }).click(); // before the rows have stopped moving
    await expect(points).toHaveText('26'); await expect(points).toHaveAttribute('data-next', '27');
    await page.getByRole('button', { name: 'Reset' }).click(); await expect(points).toHaveText('25'); await expect(points).not.toHaveAttribute('data-next');
  });
  /* A save is on its way for about three seconds, and on a busy machine that passes between two looks of the test. So the page's own clock
     is stopped while the save travels, the test does its part, and the clock goes on. Nothing is waited for by guessing. */
  const clock = (page: import('@playwright/test').Page, on: boolean) => page.evaluate((on) => { const { clock } = (window as unknown as { probe: { clock: { paused(v: boolean): void } } }).probe; clock.paused(!on); }, on);
  /** Stopped by the submit itself, in the same step of the page. Stopped any earlier, the page could still be on its way to the form. */
  const saving = async (page: import('@playwright/test').Page) => {
    await page.evaluate(() => { const { clock } = (window as unknown as { probe: { clock: { paused(v: boolean): void } } }).probe; document.addEventListener('submit', () => { clock.paused(true); }, { once: true, capture: true }); });
    await page.getByRole('button', { name: 'Save', exact: true }).click(); await expect(page.locator('.entry-state')).toHaveText('Saving');
  };
  const atBoard = async (page: import('@playwright/test').Page) => {
    await open(page, '/?probe'); await expect(page.locator('html')).toHaveClass(/\bgl\b/, { timeout: 20_000 }); await page.evaluate(() => { scrollTo(0, innerHeight * 2); }); await expect(page.locator('.behind')).toHaveClass(/ready/);
    return { points: page.locator('.bd tr[data-team=Charlie] .bd-p'), state: page.locator('.entry-state'), more: page.getByRole('button', { name: 'More kills' }), save: page.getByRole('button', { name: 'Save', exact: true }) };
  };
  test('a save on its way: another change stays a draft, and pressing save again saves once', async ({ page }) => {
    const { points, state, more, save } = await atBoard(page);
    await more.click(); await expect(state).toHaveText('Not saved yet'); await expect(points).toHaveText('25');
    await saving(page); await expect(points).toHaveText('25'); await save.click(); await save.click(); await expect(state).toHaveText('Saving'); // nothing has arrived yet
    await more.click(); await expect(state).toHaveText('Saving'); await clock(page, true);
    await expect(points).toHaveText('26', { timeout: 9000 }); await expect(state).toHaveText('Not saved yet'); await expect(points).toHaveAttribute('data-next', '27');
    await save.click(); await expect(points).toHaveText('27', { timeout: 9000 }); await expect(state).toHaveText('Saved');
  });
  test('a save on its way: reset wins, and nothing old is written over it', async ({ page }) => {
    const { points, state, more } = await atBoard(page);
    await more.click(); await saving(page); await page.getByRole('button', { name: 'Reset' }).click(); await expect(state).toHaveText(''); await clock(page, true);
    // The light still runs its way. When it is out, the save would have landed.
    await expect.poll(() => page.evaluate(() => (window as unknown as { probe: { trip: { leg: number } } }).probe.trip.leg), { timeout: 12_000 }).toBe(-1);
    await expect(points).toHaveText('25'); await expect(state).toHaveText('');
  });
  test('a save on its way: a turned screen, a long scroll and a lost graphics card all let it end', async ({ page }) => {
    test.setTimeout(60_000); // three saves, each with its own way there
    const { points, state, more, save } = await atBoard(page), { width = 0, height = 0 } = page.viewportSize() ?? {};
    await more.click(); await saving(page); await page.setViewportSize({ width: height, height: width }); await clock(page, true);
    await expect(points).toHaveText('26', { timeout: 9000 }); await expect(state).toHaveText('Saved');
    await page.setViewportSize({ width, height }); await expect(page.locator('html')).toHaveClass(/\bgl\b/); await page.evaluate(() => { scrollTo(0, innerHeight * 2); }); await expect(page.locator('.behind')).toHaveClass(/ready/);
    await more.click(); await saving(page); await page.evaluate(() => { scrollTo(0, 0); }); await clock(page, true); await expect(points).toHaveText('27', { timeout: 9000 }); await expect(state).toHaveText('Saved');
    await page.evaluate(() => { scrollTo(0, innerHeight * 2); }); await expect(page.locator('.behind')).toHaveClass(/ready/); await more.click(); await saving(page);
    await page.evaluate(() => { document.querySelector<HTMLCanvasElement>('.pin canvas')?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext(); }); await clock(page, true);
    await expect(points).toHaveText('28', { timeout: 9000 }); await expect(state).toHaveText('Saved'); await expect(save).toBeEnabled();
  });
  test('leaving the page during a save and coming back leaves no half-saved table', async ({ page }) => {
    const { more } = await atBoard(page); await more.click(); await saving(page);
    await page.goto('/about'); await page.goBack(); await expect(page.locator('html')).toHaveClass(/\brun\b/);
    await expect(page.locator('.entry-state')).not.toHaveText('Saving'); await expect(page.locator('.bd tr[data-team=Charlie] .bd-p')).toHaveText('25');
  });
  test('with reduced motion a save is there at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page); const points = page.locator('.bd tr[data-team=Charlie] .bd-p');
    await page.getByRole('button', { name: 'More kills' }).click(); await page.getByRole('button', { name: 'Save', exact: true }).click(); await expect(page.locator('.entry-state')).toHaveText('Saved'); await expect(points).toHaveText('26');
  });
});

test.describe('what the phone review found', () => {
  test.use(PHONE);
  /** Which part stands under the middle of the window. */
  const under = (page: import('@playwright/test').Page, selector: string) => page.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return Boolean(r && r.top <= innerHeight / 2 && r.bottom >= innerHeight / 2); }, selector);
  for (const place of ['.arc-tool', '.gate-tool', '.sheet', '.crossed li:nth-child(3)']) test(`a phone that is turned stays at ${place}, and comes back to it`, async ({ page }) => {
    await open(page); await expect(page.locator('html')).toHaveClass(/\bgl\b/, { timeout: 20_000 });
    await page.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); if (r) scrollTo(0, r.top + scrollY + r.height / 2 - innerHeight / 2); }, place); await page.waitForTimeout(500);
    await page.setViewportSize({ width: 844, height: 390 }); await expect.poll(() => under(page, place)).toBe(true); await page.waitForTimeout(600);
    await page.setViewportSize({ width: 390, height: 844 }); await expect.poll(() => under(page, place)).toBe(true);
  });
  test('a phone turned in the opening comes back to a scene, never between two', async ({ page }) => {
    await open(page); await expect(page.locator('html')).toHaveClass(/\bgl\b/, { timeout: 20_000 }); await page.evaluate(() => { scrollTo(0, innerHeight * 1.7); }); await page.waitForTimeout(500);
    await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(900); await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('.p-product')).not.toHaveClass(/gone/); await expect(page.locator('.behind')).toHaveClass(/ready/); await expect(page.locator('.entry')).toBeInViewport({ ratio: 1 });
  });
  test('what is chosen at the gate and what happens there are on one screen', async ({ page }) => {
    await open(page); await expect(page.locator('.gate-tool')).toBeAttached(); await go(page, at('.camera', .02)); await expect(page.locator('.gate-tool')).toHaveClass(/live/, { timeout: 20_000 });
    await page.evaluate(() => { const r = document.querySelector('.camera')?.getBoundingClientRect(); if (r) scrollTo(0, r.top + scrollY); });
    for (const seen of ['.camera', '.outcome', '.ask fieldset:nth-of-type(1)', '.ask fieldset:nth-of-type(2)', '#camera-sure']) await expect(page.locator(seen)).toBeInViewport({ ratio: .99 });
  });
  test('a browser set to twice the text size gets a page that flows', async ({ page }) => {
    await page.addInitScript(() => { new MutationObserver((_, o) => { if (document.querySelector('html')) { document.documentElement.style.fontSize = '32px'; o.disconnect(); } }).observe(document, { childList: true }); });
    await open(page); await expect(page.locator('html')).toHaveClass(/flat/); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(await page.locator('.pitch').evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThan(28);
    expect(await page.evaluate(() => { const a = document.querySelector('.who')?.getBoundingClientRect(), b = document.querySelector('.still.letter')?.getBoundingClientRect(); return a && b ? a.top - (b.top + b.height * .78) : -1; })).toBeGreaterThan(0); // the words stand under the letter
  });
  test('in high contrast a crossed-out rule still looks crossed out', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' }); await open(page);
    expect(await page.locator('.crossed del').first().evaluate((e) => getComputedStyle(e).textDecorationLine)).toBe('line-through');
  });
  test('a swipe that starts on a handle of the dial scrolls; a finger that rests on it turns it', async ({ page }) => {
    await open(page); const puck = page.locator('.puck[data-name=back], .puck').nth(2), was = await puck.getAttribute('aria-valuetext');
    await page.evaluate(() => { const r = document.querySelector('.dial')?.getBoundingClientRect(); if (r) scrollTo(0, r.top + scrollY - 160); }); await page.waitForTimeout(700);
    await expect(page.locator('.arc-tool')).not.toHaveClass(/telling/, { timeout: 8000 }); // the day is told once first, and the handles move with it
    const cdp = await page.context().newCDPSession(page), b = await puck.boundingBox(), y0 = await page.evaluate(() => scrollY); if (!b) throw new Error('no handle');
    const x = b.x + b.width / 2, y = b.y + b.height / 2, touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: { x: number; y: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    // The first move goes out with the touch: waiting for an answer in between can take longer than the 140 ms after which a finger counts as resting.
    await Promise.all([touch('touchStart', { x, y }), touch('touchMove', { x, y: y - 14 }), touch('touchMove', { x, y: y - 28 })]); for (let i = 3; i <= 12; i++) { await touch('touchMove', { x, y: y - i * 14 }); await page.waitForTimeout(12); } await touch('touchEnd'); await page.waitForTimeout(500);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(y0 + 60); expect(await puck.getAttribute('aria-valuetext')).toBe(was);
    const c = await puck.boundingBox(), y1 = await page.evaluate(() => scrollY); if (!c) throw new Error('no handle'); const u = c.x + c.width / 2, v = c.y + c.height / 2;
    await touch('touchStart', { x: u, y: v }); await page.waitForTimeout(260); for (let i = 1; i <= 12; i++) { await touch('touchMove', { x: u, y: v - i * 9 }); await page.waitForTimeout(16); } await touch('touchEnd'); await page.waitForTimeout(400);
    expect(await puck.getAttribute('aria-valuetext')).not.toBe(was); expect(Math.abs(await page.evaluate(() => scrollY) - y1)).toBeLessThan(4);
  });
  for (const [width, height] of [[320, 568], [390, 844], [430, 932], [768, 1024]] as const) test(`${String(width)}: with reduced motion the address at the end stands on dark ground`, async ({ page }) => {
    await page.setViewportSize({ width, height }); await page.emulateMedia({ reducedMotion: 'reduce' }); await open(page); await page.evaluate(() => { scrollTo(0, document.documentElement.scrollHeight); }); await page.waitForTimeout(900);
    const links = page.locator('.foot-links a'); await links.first().evaluate(() => { for (const a of document.querySelectorAll<HTMLElement>('.foot-links a')) { a.style.color = 'transparent'; a.style.textDecorationColor = 'transparent'; } });
    for (const link of await links.all()) { const clip = await link.boundingBox(); if (!clip) throw new Error('no link'); const { data, info } = await sharp(await page.screenshot({ clip })).greyscale().raw().toBuffer({ resolveWithObject: true });
      const lit = [...data].filter((_, i) => i % info.channels === 0).sort((a, z) => a - z)[Math.floor(data.length / info.channels * .97)] ?? 255; expect(lit, 'the ground behind the link, 0 to 255').toBeLessThan(96); } // ivory on this grey is 5.6 to 1
  });
});
