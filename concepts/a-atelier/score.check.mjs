// Operates the live scoring in a real browser. Start ../serve.mjs, then: PLAYWRIGHT=/path/to/playwright-core node score.check.mjs
import { createRequire } from 'node:module';
import { strict as assert } from 'node:assert';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright-core');
const browser = await chromium.launch({ channel: 'chrome' });
for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  const page = await browser.newPage({ viewport });
  await page.goto('http://localhost:4180/a-atelier/?still');
  const tall = viewport.width < 900, start = [['Bravo', 47], ['Alpha', 39], ['Delta', 25], ['Charlie', 25]];
  const table = () => page.$$eval('.srow', (rows) => rows.map((r) => [r.querySelector('.s-team').textContent, Number(r.querySelector('.s-sum > span').textContent.split('= ')[1])]));
  const press = async (team, field, sign, times = 1) => {
    if (tall) await page.click(`.srow:has(.s-team:text-is("${team}"))`);
    for (let i = 0; i < times; i++) await page.locator(`.under button[aria-label="${team}, ${field}, ${sign} one"]`).click({ force: true });
  };
  await page.click('.igri .lift');
  assert.deepEqual(await table(), start, 'untouched');
  await press('Charlie', 'place', 'minus'); // third, where Delta already is
  assert.deepEqual(await table(), start, 'a draft changes nothing');
  await page.click('.key.save');
  assert.equal(await page.textContent('.rule'), 'Two teams have the same placement; nothing saved.');
  assert.deepEqual(await table(), start, 'refused');
  await press('Charlie', 'place', 'minus', 2); await press('Charlie', 'kills', 'plus', 10); await press('Bravo', 'place', 'plus', 3);
  await page.click('.key.save');
  assert.deepEqual(await table(), [['Charlie', 42], ['Bravo', 40], ['Alpha', 39], ['Delta', 25]], 'saved');
  await page.click('.igri .key:text-is("Reset")');
  assert.deepEqual(await table(), start, 'reset');
  // Crossing the line between the two layouts starts the page again, in the other format; the visitor's result comes along.
  await press('Delta', 'place', 'plus', 2); await page.click('.key.save');
  const saved = await table();
  await Promise.all([page.waitForNavigation(), page.setViewportSize(tall ? { width: 1440, height: 900 } : { width: 390, height: 844 })]);
  await page.waitForSelector('.srow', { state: 'attached' });
  assert.deepEqual(await table(), saved, 'kept across a resize');
  assert.match(await page.textContent('.rule'), /^Delta /, 'the note is about the change');
  await page.reload(); await page.waitForSelector('.srow', { state: 'attached' });
  assert.deepEqual(await table(), start, 'an ordinary reload starts fresh');
  await page.close();
}
await browser.close();
console.log('live scoring ok');
