import { DESKTOP, expect, open, PHONE, test, violations } from './page';

// What V3.1 added: the yard, the score that is not saved yet, the rules he crossed out, and the last frame.
const NOGL = () => { const get = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) => unknown; Object.assign(HTMLCanvasElement.prototype, { getContext(this: HTMLCanvasElement, kind: string, ...rest: unknown[]) { return kind.startsWith('webgl') ? null : get.call(this, kind, ...rest); } }); };
const at = (selector: string, share: number) => ({ selector, share });
const go = (page: import('@playwright/test').Page, { selector, share }: ReturnType<typeof at>) => page.evaluate(({ selector, share }) => { const r = document.querySelector(selector)?.getBoundingClientRect(); if (r) scrollTo(0, r.top + scrollY - innerHeight * share); }, { selector, share });

for (const [name, device] of [['desktop', DESKTOP], ['phone', PHONE]] as const) test.describe(name, () => {
  test.use(device);
  test('the yard: the answer comes when the piece stands there, and only an allow opens the gate', async ({ page }) => {
    await open(page); await go(page, at('.camera', .1));
    const tool = page.locator('.gate-tool'), pick = (label: string) => page.locator('.ask label', { hasText: label }).click();
    await expect(tool).toHaveClass(/live/, { timeout: 20_000 }); await expect(tool).toHaveAttribute('data-outcome', 'DENIED'); await expect(page.locator('.outcome')).toHaveText('Denied');
    await pick('Van'); await expect(page.getByRole('radio', { name: 'Vehicle lane' })).toBeChecked(); // it turns up where vans do
    await expect(tool).toHaveAttribute('data-outcome', 'ALLOWED'); await expect(page.locator('.reason')).toHaveText('Authorized object permitted: Allow vans in the lane. The gate opens.');
    await pick('Walkway'); await expect(tool).toHaveAttribute('data-outcome', 'UNKNOWN');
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
    await expect(rows.first().locator('ins')).toHaveText('Replace the whole match at once.'); await expect(rows.first().getByRole('link')).toHaveAttribute('href', '/work/igri');
  });
  test('the last frame: no word lies on the letter, and writing to him is one step away', async ({ page }) => {
    await open(page); await expect(page.locator('html')).toHaveClass(/\bgl\b/, { timeout: 20_000 });
    await page.evaluate(() => { scrollTo(0, document.documentElement.scrollHeight); }); await expect(page.locator('.foot-set canvas')).toBeAttached(); await page.waitForTimeout(2600);
    await expect(page.locator('.foot').getByRole('link', { name: 'Write to Gaurav' })).toBeInViewport();
    /** The canvas is transparent where there is no letter: light pixels under a word would be metal. */
    const box = await page.locator('.foot-ask').evaluate((e) => { 
      // The lines are blocks as wide as the column; only the letters themselves count.
      const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), all: DOMRect[] = []; while (walk.nextNode()) { const r = document.createRange(); r.selectNodeContents(walk.currentNode); all.push(...r.getClientRects()); }
      const x = Math.min(...all.map((r) => r.left)), y = Math.min(...all.map((r) => r.top)); return { x, y, width: Math.max(...all.map((r) => r.right)) - x, height: Math.max(...all.map((r) => r.bottom)) - y };
    });
    await page.evaluate(() => { for (const e of document.querySelectorAll<HTMLElement>('.foot-say, .foot-links, .foot nav')) e.style.visibility = 'hidden'; });
    const shot = await page.screenshot({ clip: { ...box, width: Math.min(box.width, (page.viewportSize()?.width ?? 0) - box.x) } }), brightest = await page.evaluate(async (data) => {
      const image = new Image(); image.src = `data:image/png;base64,${data}`; await image.decode(); const c = document.createElement('canvas'); c.width = image.width; c.height = image.height; const x = c.getContext('2d'); if (!x) return 255;
      x.drawImage(image, 0, 0); const p = x.getImageData(0, 0, c.width, c.height).data; let most = 0; for (let i = 0; i < p.length; i += 4) most = Math.max(most, p[i] ?? 0); return most;
    }, shot.toString('base64'));
    expect(brightest).toBeLessThan(90);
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
});
