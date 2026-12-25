import { describe, expect, it, vi } from 'vitest';
import { validateContact } from '../../src/lib/contact';
import { handleContact, type ContactConfig } from '../../src/lib/send-contact';

const good = { name: 'Asha Rao', email: 'asha@example.com', subject: 'A project', message: 'Hello, I would like to talk.', extra: '', token: 'token' };
const config: ContactConfig = {
  RESEND_API_KEY: 'key-value', CONTACT_TO: 'to@example.com', CONTACT_FROM: 'Site <site@example.com>',
  TURNSTILE_SECRET_KEY: 'secret-value', PUBLIC_TURNSTILE_SITE_KEY: 'site-value',
};
const request = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://localhost/api/contact', {
    method: 'POST',
    headers: { host: 'site.test', origin: 'https://site.test', 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

/** Answers the visitor check, then the mail provider. No test reaches the network. */
function run(req: Request, { check, send, settings = config }: { check?: () => Promise<Response>; send?: () => Promise<Response>; settings?: ContactConfig } = {}) {
  const log = vi.fn<(line: string) => void>();
  const fetch = vi.fn<typeof globalThis.fetch>((url) =>
    String(url).includes('cloudflare')
      ? (check ?? (async () => Response.json({ success: true, hostname: 'site.test' })))()
      : (send ?? (async () => Response.json({ id: '1' })))(),
  );
  return { fetch, log, done: handleContact(req, settings, { fetch, log, timeoutMs: 20 }) };
}
const outcome = async (r: ReturnType<typeof run>) => { const res = await r.done; return [res.status, await res.json()] as const; };
const hang = () => new Promise<Response>((_, reject) => setTimeout(() => reject(new DOMException('late', 'TimeoutError')), 5));

describe('schema', () => {
  it('accepts a good message and trims it', () => {
    expect(validateContact({ ...good, name: ' Asha Rao ' })).toEqual({ data: good });
  });
  it.each([
    ['name', '', /your name/], ['name', 'x'.repeat(101), /100/], ['name', 'Asha\nBcc: a@b.co', /one line/], ['name', undefined, /your name/],
    ['email', '', /email/], ['email', 'asha@', /name@example.com/], ['email', 'a@b.co\r\nBcc: c@d.co', /name@example.com/],
    ['email', `${'x'.repeat(250)}@b.co`, /too long/], ['email', 'a@b.co, c@d.co', /name@example.com/],
    ['subject', ' ', /subject/], ['subject', 'x'.repeat(151), /150/], ['subject', 'Hi\r\nBcc: a@b.co', /one line/], ['subject', 'Hi\u2028there', /one line/],
    ['message', 'short', /10/], ['message', 'x'.repeat(4001), /4,000/], ['message', 7, /message/],
    ['token', '', /visitor check/], ['token', 'x'.repeat(2049), /by email/],
  ] as const)('refuses %s = %j', (field, value, message) => {
    const result = validateContact({ ...good, [field]: value });
    expect(Object.keys('fields' in result ? result.fields : {})).toEqual([field]);
    expect('fields' in result && result.fields[field]).toMatch(message);
  });
});

describe('endpoint', () => {
  it('verifies the visitor, then sends plain text with a fixed sender', async () => {
    const r = run(request(good));
    expect(await outcome(r)).toEqual([200, { ok: true }]);
    const [verify, send] = r.fetch.mock.calls;
    expect(String(verify?.[1]?.body)).toBe('secret=secret-value&response=token');
    expect(send?.[0]).toBe('https://api.resend.com/emails');
    expect(JSON.parse(String(send?.[1]?.body))).toEqual({
      from: 'Site <site@example.com>', to: ['to@example.com'], reply_to: 'asha@example.com',
      subject: 'Portfolio: A project', text: 'From: Asha Rao <asha@example.com>\n\nHello, I would like to talk.',
    });
    expect(r.log).not.toHaveBeenCalled();
  });
  it('accepts the longest message in Devanagari', async () => {
    const full = { ...good, name: 'अ'.repeat(100), subject: 'अ'.repeat(150), message: 'अ'.repeat(4000), token: 'x'.repeat(2048) };
    expect((await outcome(run(request(full))))[0]).toBe(200);
  });

  it.each([
    ['another site', request(good, { origin: 'https://evil.test' }), 403, 'cross_origin'],
    ['a sandboxed page', request(good, { origin: 'null' }), 403, 'cross_origin'],
    ['another port', request(good, { origin: 'https://site.test:8443' }), 403, 'cross_origin'],
    ['a form post', request('name=x', { 'content-type': 'application/x-www-form-urlencoded' }), 415, 'not_json'],
    ['a type that only looks like JSON', request(good, { 'content-type': 'text/plain; application/json' }), 415, 'not_json'],
    ['a large body with a small Content-Length', request({ ...good, message: 'x'.repeat(17_000) }, { 'content-length': '10' }), 413, 'too_large'],
    ['broken JSON', request('{"name":'), 422, 'invalid'],
    ['an array', request([good]), 422, 'invalid'],
    ['line breaks in the subject', request({ ...good, subject: 'Hi\r\nBcc: a@b.co' }), 422, 'invalid'],
  ])('refuses %s without calling anyone', async (_, req, status, error) => {
    const r = run(req);
    expect(await outcome(r)).toEqual([status, expect.objectContaining({ error })]);
    expect(r.fetch).not.toHaveBeenCalled();
  });
  it('refuses a request without an Origin', async () => {
    const req = request(good);
    req.headers.delete('origin');
    expect((await outcome(run(req)))[0]).toBe(403);
  });
  it('names the field that is wrong', async () => {
    expect((await outcome(run(request({ ...good, email: 'asha' }))))[1]).toEqual({ error: 'invalid', fields: { email: expect.any(String) } });
  });
  it('stops reading an endless body', async () => {
    let sent = 0;
    const body = new ReadableStream({ pull(c) { sent += 4096; c.enqueue(new Uint8Array(4096)); } });
    const req = new Request('http://localhost/api/contact', {
      method: 'POST', body, duplex: 'half',
      headers: { host: 'site.test', origin: 'https://site.test', 'content-type': 'application/json' },
    } as RequestInit);
    expect((await outcome(run(req)))[0]).toBe(413);
    expect(sent).toBeLessThan(64 * 1024);
  });
  it('answers a filled honeypot like a success and sends nothing', async () => {
    const r = run(request({ ...good, extra: 'buy now' }));
    expect(await outcome(r)).toEqual([200, { ok: true }]);
    expect(r.fetch).not.toHaveBeenCalled();
  });

  it.each(Object.keys(config) as (keyof ContactConfig)[])('answers 503 without %s and logs only its name', async (name) => {
    const r = run(request(good), { settings: { ...config, [name]: '' } });
    expect(await outcome(r)).toEqual([503, { error: 'not_configured' }]);
    expect(r.log.mock.calls).toEqual([[`contact: missing ${name}`]]);
    expect(r.fetch).not.toHaveBeenCalled();
  });

  const verdict = (code: string) => async () => Response.json({ success: false, 'error-codes': [code] });
  it.each([
    ['a failed check', { check: verdict('timeout-or-duplicate') }, 403, 'visitor_check_failed', 1],
    ['a check passed on another site', { check: async () => Response.json({ success: true, hostname: 'evil.test' }) }, 403, 'visitor_check_failed', 1],
    ['a refused secret', { check: verdict('invalid-input-secret') }, 503, 'not_configured', 1],
    ['a fault at Cloudflare', { check: verdict('internal-error') }, 502, 'visitor_check_unavailable', 1],
    ['a check that is not JSON', { check: async () => new Response('<html>', { status: 500 }) }, 502, 'visitor_check_unavailable', 1],
    ['a check timeout', { check: hang }, 502, 'visitor_check_unavailable', 1],
    ['a provider error', { send: async () => new Response('asha@example.com is blocked', { status: 422 }) }, 502, 'send_failed', 2],
    ['no connection to the provider', { send: async () => { throw new TypeError('fetch failed'); } }, 502, 'send_failed', 2],
    ['a provider timeout', { send: hang }, 504, 'send_timeout', 2],
  ])('reports %s', async (_, parts, status, error, calls) => {
    const r = run(request(good), parts);
    expect(await outcome(r)).toEqual([status, { error }]);
    expect(r.fetch).toHaveBeenCalledTimes(calls);
    expect(r.log.mock.calls.join()).not.toMatch(/asha|project|talk|value|example/i);
  });
  it("lets Cloudflare's test secret answer for another host", async () => {
    const settings = { ...config, TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA' };
    expect((await outcome(run(request(good), { settings, check: async () => Response.json({ success: true, hostname: 'example.com' }) })))[0]).toBe(200);
  });
  it('gives both services a deadline', async () => {
    const r = run(request(good));
    await r.done;
    const signals = r.fetch.mock.calls.map(([, init]) => init?.signal);
    expect(signals.map((s) => s?.aborted)).toEqual([false, false]);
    await vi.waitFor(() => expect(signals.map((s) => s?.aborted)).toEqual([true, true]));
  });
});
