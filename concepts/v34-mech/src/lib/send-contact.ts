import { validateContact, type ContactErrorCode, type ContactReply, type FieldErrors } from './contact';

const MAX_BYTES = 16 * 1024;
const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const SEND_URL = 'https://api.resend.com/emails';

export type ContactConfig = Record<
  'RESEND_API_KEY' | 'CONTACT_TO' | 'CONTACT_FROM' | 'TURNSTILE_SECRET_KEY' | 'PUBLIC_TURNSTILE_SITE_KEY',
  string | undefined
>;
type Deps = { fetch: typeof fetch; log: (line: string) => void; timeoutMs?: number };

const reply = (status: number, body: ContactReply) => Response.json(body, { status });
const fail = (status: number, error: ContactErrorCode, fields?: FieldErrors) => reply(status, fields ? { error, fields } : { error });

/** Compares with the Host header, because the server may not know its public address behind a proxy. */
function sameOrigin(headers: Headers) {
  const origin = headers.get('origin');
  return !!origin && URL.canParse(origin) && new URL(origin).host === headers.get('host');
}

/** Counts what arrives, since Content-Length can be absent or wrong. Null means over the limit. */
async function readBody(request: Request) {
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  // TypeScript's DOM types leave out async iteration of streams; Node has it. Leaving the loop cancels the stream.
  for await (const chunk of (request.body ?? []) as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size >= MAX_BYTES) return null;
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** Cloudflare's published test secrets. Their answers always name example.com. */
const TEST_SECRET = /^[123]x0+AA$/;

const timedOut = (e: unknown) => e instanceof Error && e.name === 'TimeoutError';

/** The steps are in architecture.md, "Contact endpoint". Nothing the visitor typed is ever passed to `log`. */
export async function handleContact(request: Request, config: ContactConfig, { fetch, log, timeoutMs = 8000 }: Deps): Promise<Response> {
  if (!sameOrigin(request.headers)) return fail(403, 'cross_origin');
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') return fail(415, 'not_json');
  const text = await readBody(request);
  if (text === null) return fail(413, 'too_large');

  // Before validation: without configuration there is no visitor check on the page, so every message would look invalid.
  const missing = Object.entries(config).filter(([, value]) => !value).map(([name]) => name);
  if (missing.length) {
    log(`contact: missing ${missing.join(', ')}`);
    return fail(503, 'not_configured');
  }

  const checked = validateContact(parse(text));
  if ('fields' in checked) return fail(422, 'invalid', checked.fields);
  const { name, email, subject, message, extra, token } = checked.data;
  if (extra) return reply(200, { ok: true }); // A bot filled the hidden field. Do not tell it.

  try {
    const response = await fetch(VERIFY_URL, {
      method: 'POST',
      body: new URLSearchParams({ secret: config.TURNSTILE_SECRET_KEY ?? '', response: token }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const verdict = (await response.json()) as { success?: boolean; hostname?: string; 'error-codes'?: string[] };
    if (verdict.success !== true) {
      const codes = verdict['error-codes'] ?? [];
      if (codes.some((code) => code.endsWith('-input-secret'))) {
        log('contact: TURNSTILE_SECRET_KEY was refused');
        return fail(503, 'not_configured');
      }
      return codes.includes('internal-error') ? fail(502, 'visitor_check_unavailable') : fail(403, 'visitor_check_failed');
    }
    // A check passed on some other site that uses the same key does not count here. `origin` was compared with this host above.
    const here = new URL(request.headers.get('origin') ?? '').hostname;
    if (verdict.hostname !== here && !TEST_SECRET.test(config.TURNSTILE_SECRET_KEY ?? '')) return fail(403, 'visitor_check_failed');
  } catch (e) {
    log(`contact: visitor check ${timedOut(e) ? 'timed out' : 'unreachable'}`);
    return fail(502, 'visitor_check_unavailable');
  }

  try {
    const response = await fetch(SEND_URL, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${config.RESEND_API_KEY}`,
        'content-type': 'application/json',
        'user-agent': 'portfolio-contact/1.0', // Resend may refuse requests without one.
      },
      body: JSON.stringify({
        from: config.CONTACT_FROM,
        to: [config.CONTACT_TO],
        reply_to: email,
        subject: `Portfolio: ${subject}`,
        text: `From: ${name} <${email}>\n\n${message}`,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.ok) return reply(200, { ok: true });
    log(`contact: Resend answered ${response.status}`); // Its body can repeat addresses, so only the status is logged.
    return fail(502, 'send_failed');
  } catch (e) {
    log(`contact: Resend ${timedOut(e) ? 'timed out' : 'unreachable'}`);
    return timedOut(e) ? fail(504, 'send_timeout') : fail(502, 'send_failed');
  }
}
