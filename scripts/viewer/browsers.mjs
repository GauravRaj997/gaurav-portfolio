// node scripts/viewer/browsers.mjs <port> <webkit|firefox> : the visitor's journey in another engine, desktop and phone size. Presses go through the element itself: this WebKit build reports a mouse in the wrong place, on an empty page too. Engines of Playwright, not Safari on a device.
import pw from '@playwright/test'; const [port = '4371', name = 'webkit'] = process.argv.slice(2), b = await pw[name].launch();
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const phone = w < 500, c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: phone, ...(phone && name === 'webkit' ? { isMobile: true } : {}) }), p = await c.newPage(), bad = []; p.on('pageerror', (e) => bad.push(e.message)); p.on('console', (m) => m.type() === 'error' && bad.push(m.text().slice(0, 160)));
  await p.goto(`http://127.0.0.1:${port}/?probe`); await p.waitForFunction(() => window.probe, null, { timeout: 25000 }).catch(() => bad.push('no 3D object')); await p.waitForTimeout(1500);
  const gl = await p.evaluate(() => Boolean(window.probe)); await p.evaluate(() => document.querySelector('.open-up').click()); if (gl) await p.waitForFunction(() => window.probe.object.state.wake >= 1, null, { timeout: 25000 }).catch(() => bad.push('did not open')); await p.waitForTimeout(700);
  const press = (s) => p.locator(s).filter({ visible: true }).first().evaluate((e) => e.click()); await press('.step[data-field=kills] [data-by="1"]'); await press('.save'); await p.waitForFunction(() => document.querySelectorAll('.behind tbody tr')[2]?.textContent.includes('Charlie'), null, { timeout: 12000 }).catch(() => bad.push('Charlie is not third')); await p.waitForTimeout(500);
  const row = await p.locator('.behind tbody tr').nth(2).innerText().catch(() => '?'); await p.screenshot({ path: `review/${name}-${w}.png` });
  // Every page: nothing too wide, one demo used, one picture opened, enlarged and closed with Escape.
  const DEMO = { '/work/igri': ['[data-way=single], .swap button', '.swap .said, .swap [role=status]'], '/work/winter-arc': [null, '.plan li.moved'], '/work/gategard': ['.ask input[value=person]', '.outcome, .reason'], '/work/medread': [null, '.copy[data-state=held]'], '/about': ['.selector button:nth-child(2)', '.proofs figure:nth-child(2):not([hidden])'], '/contact': [null, 'h1'] };
  for (const [path, [button, shown]] of Object.entries(DEMO)) {
    await p.goto(`http://127.0.0.1:${port}${path}`); await p.waitForTimeout(900); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) bad.push(`${path} ${o}px too wide`);
    if (button) await press(button); if (path === '/work/winter-arc') { await p.locator('.puck[data-name=leaveHomeTime]').focus(); await p.keyboard.press('PageUp'); }
    if (path === '/work/medread') await p.locator('#conf').evaluate((e) => { e.value = '60'; e.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(1200); if (!await p.locator(shown).filter({ visible: true }).count()) bad.push(`${path}: the demo shows no ${shown}`);
    const picture = p.locator('main a.view').filter({ visible: true }).first(); if (!await picture.count()) continue;
    await picture.scrollIntoViewIfNeeded(); await picture.evaluate((e) => e.click()); await p.waitForTimeout(900); const open = () => p.locator('dialog.viewer').isVisible(); if (!await open()) bad.push(`${path}: no viewer`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400); if (await open()) bad.push(`${path}: Escape does not close`);
  }
  console.log(name, `${w}x${h}`, gl ? '3D' : 'still', JSON.stringify(row), bad.length ? bad : 'no errors'); await c.close();
}
await b.close();
