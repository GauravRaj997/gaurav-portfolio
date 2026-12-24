import { z } from 'astro/zod';

// Zod otherwise probes `new Function`, which the site's Content Security Policy blocks and reports in the console.
z.config({ jitless: true });

const LINE_BREAK = /[\p{Cc}\u2028\u2029]/u;
const line = (what: string, max: number) =>
  z
    .string({ error: `Enter ${what}.` })
    .trim()
    .min(1, `Enter ${what}.`)
    .max(max, `Shorten this to ${max} characters or fewer.`)
    .refine((v) => !LINE_BREAK.test(v), 'Keep this on one line, without line breaks.');

/** The form sends exactly these names. A full message in a three-byte script still fits the endpoint's 16 KB. */
export const contactSchema = z.object({
  name: line('your name', 100),
  email: z
    .string({ error: 'Enter your email address.' })
    .trim()
    .min(1, 'Enter your email address.')
    .max(254, 'This address is too long. Check it for extra text.')
    .pipe(z.email('Check the address. It should look like name@example.com.')),
  subject: line('a subject', 150),
  message: z
    .string({ error: 'Write your message.' })
    .trim()
    .min(10, 'Write a little more, at least 10 characters.')
    .max(4000, 'Shorten your message to 4,000 characters or fewer.'),
  /** Honeypot: hidden from people. The name means nothing to browsers, so autofill leaves it alone. */
  extra: z.string().default(''),
  /** Turnstile's token. Set the widget's response-field-name to "token". */
  token: z
    .string({ error: 'Complete the visitor check.' })
    .min(1, 'Complete the visitor check.')
    .max(2048, 'The visitor check is not valid. Reload the page and try again.'),
});

export type Contact = z.output<typeof contactSchema>;
export type FieldErrors = Partial<Record<keyof Contact, string>>;
/** `rate_limited` is not sent by the endpoint: the form uses it for a 429 from the firewall, whose body is not JSON. */
export type ContactErrorCode =
  | 'cross_origin'
  | 'not_json'
  | 'too_large'
  | 'invalid'
  | 'not_configured'
  | 'visitor_check_failed'
  | 'visitor_check_unavailable'
  | 'send_failed'
  | 'send_timeout'
  | 'rate_limited';
export type ContactReply = { ok: true } | { ok?: false; error: ContactErrorCode; fields?: FieldErrors };

/** The first problem in each field, in words the form can show as they are. */
export function validateContact(input: unknown): { data: Contact } | { fields: FieldErrors } {
  const result = contactSchema.safeParse(input);
  if (result.success) return { data: result.data };
  const fields: FieldErrors = {};
  for (const { path, message } of result.error.issues) {
    const field = path[0] as keyof Contact | undefined;
    if (field) fields[field] ??= message;
  }
  return { fields };
}
