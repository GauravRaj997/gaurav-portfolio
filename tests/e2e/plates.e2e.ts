import { expect, open, test } from './page';

// A plate is drawn once and shown at every size. Below a certain size its text stops shrinking, so its cells must have room for it.
const PLATES = [
  ['/', '.igri-pin'], ['/', '.arc .phone.mid'], ['/', '.guard-gate'], ['/', '.pass'], ['/', '.med-phone'],
  ['/work/igri', '.board'], ['/work/winter-arc', '.phone.mid'], ['/work/gategard', '.guard-gate'], ['/work/medread', '.pass'], ['/work/medread', '.med-phone'],
] as const;
for (const [width, height] of [[360, 640], [390, 844], [844, 390], [1024, 768], [1280, 720], [1366, 640], [1366, 768], [1440, 900]] as const) {
  test.describe(`lifted at ${width}x${height}`, () => {
    test.use({ viewport: { width, height }, contextOptions: { reducedMotion: 'reduce' } });
    test('every word stays in its cell and the controls stay off the plate', async ({ page }) => {
      test.setTimeout(90_000);
      const wrong: string[] = [];
      for (const [path, selector] of PLATES) {
        await open(page, path);
        const host = page.locator(selector), lift = host.locator('.lift');
        if (!await lift.isVisible()) continue;
        await lift.evaluate((e: HTMLElement) => { e.scrollIntoView({ block: 'center' }); e.click(); });
        for (const plate of [0, 1]) {
          const found = await host.evaluate(async (x: HTMLElement, plate) => {
            const bar = x.querySelector<HTMLElement>('.xbar') ?? document.querySelector<HTMLElement>(x.dataset['bar'] ?? '');
            const tab = bar?.querySelector<HTMLElement>(`[data-plate="${plate}"]`);
            if (plate) tab?.click();
            await new Promise((done) => setTimeout(done, 300));
            const under = [...x.querySelectorAll<HTMLElement>('.under')].find((u) => !u.inert);
            if (!bar || !under || (plate && !tab)) return [];
            const out: string[] = [], texts: { r: DOMRect; text: string; cell: Element }[] = [], walk = document.createTreeWalker(under, NodeFilter.SHOW_TEXT);
            while (walk.nextNode()) {
              const text = walk.currentNode.textContent?.trim() ?? '', parent = walk.currentNode.parentElement, range = document.createRange();
              if (!text || !parent?.checkVisibility()) continue;
              range.selectNodeContents(walk.currentNode);
              const cell = parent.closest('.cell, .judge > *, .rule, .key, .srow > *, .stepper') ?? parent, c = cell.getBoundingClientRect();
              for (const r of range.getClientRects()) {
                texts.push({ r, text, cell });
                if (r.left < c.left - 2 || r.right > c.right + 2 || r.top < c.top - 2 || r.bottom > c.bottom + 2) out.push(`"${text}" leaves its cell`);
              }
            }
            texts.forEach((a, i) => { for (const b of texts.slice(i + 1)) if (a.cell !== b.cell && Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 2 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 4) out.push(`"${a.text}" runs into "${b.text}"`); });
            // Where the plate is taller than the window, its controls stick to the window's lower edge on purpose.
            const plateBox = under.getBoundingClientRect(), say = [...bar.querySelectorAll('p')].find((p) => !p.hidden && p.clientWidth > 5);
            if (plateBox.height + 70 < innerHeight && Math.min(bar.getBoundingClientRect().top, say?.getBoundingClientRect().top ?? Infinity) < plateBox.bottom - 2) out.push('the controls cover the plate');
            return [...new Set(out)];
          }, plate);
          wrong.push(...found.map((f) => `${path} ${selector} ${plate}: ${f}`));
        }
      }
      expect(wrong).toEqual([]);
    });
  });
}
