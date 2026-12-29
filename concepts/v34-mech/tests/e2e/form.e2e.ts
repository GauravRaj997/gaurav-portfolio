import { DESKTOP, expect, open, PHONE, test, violations } from './page';
import type { Page } from '@playwright/test';

// The build with a key. Neither Cloudflare nor the endpoint is asked: both are answered here.
const at = (port = process.env['FORM_PORT'] ?? '4373') => `http://127.0.0.1:${port}/contact`;
// Like the real one, it gives no token while the connection is gone.
const WIDGET = `window.turnstile = { n: 0, render(box, o) { const i = document.createElement('input'); i.type = 'hidden'; i.name = 'token'; box.append(i); setTimeout(() => { if (!navigator.onLine) return; i.value = 'token-' + this.n++; o.callback(i.value); }, 50); return 'w'; }, remove() { document.querySelector('[name=token]').remove(); } };`;
const send = (page: Page) => page.getByRole('button', { name: 'Send the message' }).click();

async function start(page: Page, answer: { status: number; body?: string }, asked: unknown[] = []) {
  await page.route('https://challenges.cloudflare.com/**', (route) => route.fulfill({ contentType: 'text/javascript', body: WIDGET }));
  await page.route('**/api/contact', (route) => { asked.push(route.request().postDataJSON()); return route.fulfill({ status: answer.status, contentType: 'application/json', body: answer.body ?? '' }); });
  await open(page, at());
}
async function write(page: Page) {
  await page.getByLabel('Your name').fill('Test Person');
  await page.getByLabel('Your email').fill('test@example.com');
  await page.getByLabel('Subject').fill('A small shop');
  await page.getByLabel('What you need').fill('Ten products, by March, please.');
  await expect(page.locator('[name=token]')).toHaveValue(/^token-/);
}

test.describe('form', () => {
  test.use(DESKTOP);

  test('the visitor check loads only when somebody starts to write', async ({ page }) => {
    await start(page, { status: 200 });
    expect(await page.locator('script[src*=cloudflare]').count()).toBe(0);
    await page.getByLabel('Your name').focus();
    await expect(page.locator('script[src*=cloudflare]')).toHaveCount(1);
  });

  test('a long message cut at an emoji still gets its answer', async ({ page }) => {
    await start(page, { status: 200, body: JSON.stringify({ error: 'send_failed' }) }); await write(page);
    await page.getByLabel('What you need').fill(`${'a'.repeat(1499)}\u{1F600} and more`);
    await send(page);
    await expect(page.locator('.failed')).toContainText('nothing was sent'); await expect(page.locator('.by-email')).toHaveAttribute('href', /%F0%9F%98%80$/);
  });

  test('an empty form names each problem, moves to the first and clears each as it is put right', async ({ page }) => {
    const asked: unknown[] = [];
    await start(page, { status: 200 }, asked);
    await send(page);
    const name = page.getByLabel('Your name');
    await expect(name).toBeFocused();
    await expect(name).toHaveAttribute('aria-invalid', 'true');
    await expect(name).toHaveAccessibleDescription('Enter your name.');
    await expect(page.locator('.said')).toContainText('another look');
    await name.fill('Test Person');
    await expect(name).not.toHaveAttribute('aria-invalid');
    await expect(page.getByLabel('Your email')).toHaveAttribute('aria-invalid', 'true');
    expect(asked).toEqual([]);
  });

  test('sent: says who gets the answer, takes the focus, and starts empty again', async ({ page }) => {
    const asked: unknown[] = [];
    await start(page, { status: 200, body: '{"ok":true}' }, asked);
    await write(page); await send(page);
    await expect(page.getByRole('heading', { name: 'Your message is on its way.' })).toBeFocused();
    await expect(page.locator('.sent-to')).toHaveText('test@example.com');
    expect(asked).toEqual([{ name: 'Test Person', email: 'test@example.com', subject: 'A small shop', message: 'Ten products, by March, please.', extra: '', token: 'token-0' }]);
    await page.getByRole('button', { name: 'Write another' }).click();
    await expect(page.getByLabel('Your name')).toBeFocused();
    await expect(page.getByLabel('Your name')).toHaveValue('');
  });

  test('problems found by the server land on their fields', async ({ page }) => {
    await start(page, { status: 200, body: '{"error":"invalid","fields":{"email":"Check the address."}}' });
    await write(page); await send(page);
    await expect(page.getByLabel('Your email')).toBeFocused();
    await expect(page.getByLabel('Your email')).toHaveAccessibleDescription('Check the address.');
  });

  // The defect in V2: the used check is replaced after every send, and its answer cleared what the server had said. It depended on which came
  // first, so here the new check answers only when told to.
  test('what the server said outlives the next visitor check and work on other fields', async ({ page }) => {
    const asked: { email?: string }[] = [];
    await start(page, { status: 200, body: '{"error":"invalid","fields":{"email":"Check the address."}}' }, asked);
    await write(page);
    await page.evaluate(() => {
      const w = window as unknown as { turnstile: { render(box: HTMLElement, o: { callback(t: string): void }): string }; answer(): void }, render = w.turnstile.render;
      w.turnstile.render = (box, o) => { w.answer = () => { render.call(w.turnstile, box, o); }; return 'held'; };
      Object.assign(w.turnstile, { remove: () => { document.querySelector('[name=token]')?.remove(); } });
    });
    await send(page);
    const email = page.getByLabel('Your email'), stands = async () => {
      await expect(email).toHaveAccessibleDescription('Check the address.'); await expect(email).toHaveAttribute('aria-invalid', 'true');
      await expect(page.locator('.said')).toHaveText('One thing needs another look.');
    };
    await expect(email).toBeFocused(); await stands();
    await page.evaluate(() => { (window as unknown as { answer(): void }).answer(); });
    await expect(page.locator('[name=token]')).toHaveValue('token-1');
    await page.waitForTimeout(300); await stands();
    await expect(email).toBeFocused();
    await page.getByLabel('Subject').fill('A larger shop'); await page.waitForTimeout(200); await stands();
    await email.fill('other@example.com');
    await expect(email).not.toHaveAttribute('aria-invalid'); await expect(email).toHaveAccessibleDescription('');
    await page.route('**/api/contact', (route) => { asked.push(route.request().postDataJSON() as { email?: string }); return route.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
    await send(page);
    await expect(page.locator('.sent')).toBeVisible();
    expect(asked.map((m) => m.email)).toEqual(['test@example.com', 'other@example.com']);
  });

  test('sending twice in a row sends once', async ({ page }) => {
    const asked: unknown[] = [];
    await start(page, { status: 200, body: '{"ok":true}' }, asked);
    await write(page);
    await page.getByRole('button', { name: 'Send the message' }).dblclick();
    await expect(page.locator('.sent')).toBeVisible();
    expect(asked).toHaveLength(1);
  });

  test('turning the device while a message is on its way does not let it go twice', async ({ page }) => {
    let asked = 0, answer = () => { /* set below */ };
    await start(page, { status: 200 });
    await page.route('**/api/contact', async (route) => { asked++; await new Promise<void>((done) => { answer = done; }); await route.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); });
    await write(page); await send(page);
    await expect(page.locator('.letter')).toHaveAttribute('data-state', 'sending');
    await page.setViewportSize({ width: 600, height: 900 }); await page.waitForTimeout(400);
    await page.getByRole('button', { name: 'Send the message' }).click({ force: true }); await page.waitForTimeout(200);
    expect(asked).toBe(1);
    answer();
    await expect(page.locator('.sent')).toBeVisible();
  });

  test('before the script is ready, Enter does not put the message in the address', async ({ page }) => {
    await page.route('**/*.js', (route) => (route.request().url().includes('early.js') ? route.continue() : route.abort()));
    await page.goto(at());
    await page.getByLabel('Your name').fill('Test Person'); await page.getByLabel('Your email').fill('test@example.com');
    await page.getByLabel('Subject').fill('A small shop'); await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    expect(page.url()).toBe(at());
    await expect(page.getByLabel('Your name')).toHaveValue('Test Person');
  });

  test('sent while offline: nothing is lost, and after reconnecting it goes', async ({ page, context }) => {
    const asked: unknown[] = [];
    await start(page, { status: 200, body: '{"ok":true}' }, asked);
    await write(page);
    await context.setOffline(true); await send(page);
    await expect(page.getByRole('alert')).toContainText('You seem to be offline');
    await expect(page.getByLabel('What you need')).toHaveValue('Ten products, by March, please.');
    await context.setOffline(false); await send(page);
    await expect(page.locator('.sent')).toBeVisible();
    expect(asked).toHaveLength(1);
  });

  test('a check that was cut off by a lost connection runs again', async ({ page, context }) => {
    await start(page, { status: 200, body: '{"ok":true}' });
    await page.getByLabel('Your name').focus(); await expect(page.locator('[name=token]')).toHaveCount(1);
    await context.setOffline(true); await context.setOffline(false);
    await write(page); await send(page);
    await expect(page.locator('.sent')).toBeVisible();
  });
});

test.describe('failures', () => {
  // The browser itself reports these answers in the console, so they are given as 200: the page reads the code in the body.
  for (const [code, words] of Object.entries({
    cross_origin: 'already holds your message', not_json: 'not with your message', too_large: 'too large', not_configured: 'not connected yet', visitor_check_failed: 'did not pass',
    visitor_check_unavailable: 'not answering', send_failed: 'nothing was sent', send_timeout: 'do not send it a second time',
  })) {
    test(`${code} is explained, and what was written stays`, async ({ page }) => {
      await start(page, { status: 200, body: JSON.stringify({ error: code }) });
      await write(page); await send(page);
      await expect(page.getByRole('alert')).toContainText(words);
      await expect(page.getByLabel('What you need')).toHaveValue('Ten products, by March, please.');
      await expect(page.locator('.by-email')).toHaveAttribute('href', /subject=A%20small%20shop&body=Ten%20products/);
      await expect(page.locator('[name=token]')).toHaveValue('token-1'); // a check counts once
    });
  }

  for (const body of ['<html>', '{"error":"something_new"}', '{"ok":false}']) test(`an answer that is not ours is not taken for success: ${body}`, async ({ page }) => {
    await start(page, { status: 200, body });
    await write(page); await send(page);
    await expect(page.getByRole('alert')).toContainText('cannot tell whether your message was sent');
  });
});

test.describe('on a phone', () => {
  test.use({ ...PHONE, contextOptions: { reducedMotion: 'reduce' } });
  test('has no accessibility violations empty, wrong or sent', async ({ page }) => {
    await start(page, { status: 200, body: '{"ok":true}' });
    expect(await violations(page)).toEqual([]);
    await send(page); await expect(page.locator('.wrong').first()).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await write(page); await send(page); await expect(page.locator('.sent')).toBeVisible();
    expect(await violations(page)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the form gives way to the address', async ({ page }) => {
    await page.goto(at());
    await expect(page.locator('form')).toBeHidden();
    await expect(page.locator('.only-nojs a')).toHaveAttribute('href', 'mailto:gauravrajgurjar38@gmail.com');
  });
});
