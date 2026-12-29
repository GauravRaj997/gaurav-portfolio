// The contact form. The plate it is on is pressed while sending, seats when the message is accepted, and lifts back with the reason
// when it is not. What the visitor wrote is never cleared by a failure.
import type { ContactErrorCode, ContactReply, FieldErrors, validateContact } from '~/lib/contact';
import { EMAIL } from '~/site';
import { all, one } from '../dom';

interface Turnstile { render(box: HTMLElement, options: Record<string, unknown>): string | undefined; remove(id: string): void }
declare global { interface Window { turnstile?: Turnstile } }

const WHY: Record<ContactErrorCode, string> = {
  invalid: 'Some fields need another look.',
  cross_origin: 'This page could not show where the message came from, so nothing was sent. The email link below already holds your message.',
  not_json: 'Something is wrong with this page, not with your message. Nothing was sent. The email link below already holds your message.',
  too_large: 'The message is too large to send from here. Shorten it and try again.',
  not_configured: 'This form is not connected yet, so nothing was sent.',
  visitor_check_failed: 'The visitor check did not pass, so nothing was sent. It is running again. Wait for it, then send again.',
  visitor_check_unavailable: 'The visitor check is not answering, so nothing was sent. Try again in a minute.',
  send_failed: 'The mail service did not take the message, so nothing was sent. Try again in a minute.',
  send_timeout: 'The mail service did not answer in time, so your message may already be with me. Please do not send it a second time from here.',
  rate_limited: 'Too many messages came in a short time, so this one was not sent. Wait a little, then send it again.',
};
const NO_ANSWER = 'No answer came back, so I cannot tell whether your message was sent. Check your connection first.';
const OFFLINE = 'You seem to be offline, so nothing was sent. What you wrote is still here. Send it again once you are connected.';
/** An error code this page has no words for is not an answer it understands. */
const isReply = (value: unknown): value is ContactReply => typeof value === 'object' && value !== null && (('ok' in value && value.ok === true) || ('error' in value && typeof value.error === 'string' && Object.hasOwn(WHY, value.error)));
/** How long a check may take before Send starts it again, in milliseconds. */
const PATIENCE = 10_000;

/** The check's script comes from Cloudflare, and only once somebody starts to write. */
const loadCheck = () => new Promise<Turnstile>((done, fail) => {
  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.onload = () => { if (window.turnstile) done(window.turnstile); else fail(new Error('Turnstile did not start')); };
  script.onerror = () => { script.remove(); fail(new Error('Turnstile did not load')); };
  document.head.append(script);
});

/** Once per page. Nothing here depends on the layout, so a turned phone cannot interrupt a message on its way. */
export function form(): void {
  const letter = one('.letter'), note = one<HTMLFormElement>('.note'), sent = one('.sent'), failed = one('.failed'), said = one('.said'), button = one('[type=submit]', note), check = one('#token');
  const fields = all<HTMLInputElement | HTMLTextAreaElement>('input:not([name=token]), textarea', note);
  let validate: Promise<typeof validateContact> | undefined, widget: string | undefined, asked = 0, checking = false, busy = false, tried = false;
  /** What the server said about a field, and the value it said it about. The rules in this page cannot know it, so checking again must not
      clear it: it stands until that value is changed or the message is sent again. */
  let verdicts: { name: string; value: string; text: string }[] = [];
  const state = (name: 'idle' | 'sending' | 'sent' | 'failed') => { letter.dataset['state'] = name; };
  const values = () => Object.fromEntries([...new FormData(note)].filter((pair): pair is [string, string] => typeof pair[1] === 'string'));

  const complain = (name: string, text = '') => {
    const at = note.querySelector(`#${name}`), bad = one(`#${name}-bad`, note);
    bad.textContent = text;
    at?.closest('.slot')?.classList.toggle('wrong', Boolean(text));
    if (at && name !== 'token') { if (text) at.setAttribute('aria-invalid', 'true'); else at.removeAttribute('aria-invalid'); }
  };
  const showErrors = (errors: FieldErrors, focus = true) => {
    for (const name of ['name', 'email', 'subject', 'message', 'token'] as const) complain(name, errors[name]);
    const count = Object.keys(errors).length;
    const text = count === 0 ? '' : count === 1 ? 'One thing needs another look.' : `${String(count)} things need another look.`;
    if (said.textContent !== text) said.textContent = text; // said again, it would be read out again
    if (count && focus) one('.wrong :is(input, textarea, #token)', note).focus();
  };

  /** A check counts once, and one that was cut off never finishes: both are thrown away. */
  const dropCheck = () => { if (widget !== undefined) window.turnstile?.remove(widget); widget = undefined; };
  const startCheck = async () => {
    if (checking || widget !== undefined) return;
    checking = true;
    try {
      const turnstile = window.turnstile ?? await loadCheck();
      asked = performance.now(); complain('token');
      widget = turnstile.render(check, {
        sitekey: note.dataset['key'], 'response-field-name': 'token', theme: 'light', size: 'flexible',
        callback: () => { if (tried) recheck(); },
        'error-callback': () => { asked = -PATIENCE; complain('token', 'The visitor check could not finish. Press Send to run it again, or write to me by email.'); return true; },
      });
    } catch { complain('token', 'The visitor check could not load. Your connection or a blocker may have stopped it. Press Send to try again, or write to me by email.'); }
    finally { checking = false; }
  };
  const start = () => {
    validate ??= import('~/lib/contact').then((m) => m.validateContact, (e: unknown) => { validate = undefined; throw e; });
    void startCheck();
    return validate;
  };

  /** After a first try, what has been put right stops being marked at once. */
  const recheck = () => {
    void start().then((judge) => {
      if (busy) return; // a message on its way says "Sending", and its answer is about to say more
      const now = values(), result = judge(now), standing = Object.fromEntries(verdicts.filter((v) => (now[v.name] ?? '') === v.value).map((v) => [v.name, v.text]));
      showErrors({ ...standing, ...('fields' in result ? result.fields : {}) }, false);
    }, () => undefined);
  };

  const fail = (text: string) => {
    state('failed');
    const { subject = '', message = '' } = values();
    failed.hidden = false; one('.why-not', failed).textContent = text; // first, whatever happens to the link
    // ponytail: some mail apps refuse very long links, so a long message goes without its end; it is still in the form
    one<HTMLAnchorElement>('.by-email', failed).href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent([...message].slice(0, 1500).join(''))}`;
    said.textContent = ''; failed.scrollIntoView({ block: 'nearest' });
  };

  note.addEventListener('focusin', () => { start().catch(() => undefined); });
  note.addEventListener('input', () => { if (tried) recheck(); });
  note.addEventListener('submit', (e) => { e.preventDefault(); void send(); });
  // Back from a lost connection: have a fresh check ready before the next Send.
  addEventListener('online', () => { if (!busy && validate && !values()['token']) { dropCheck(); void startCheck(); } });

  async function send() {
    if (busy) return;
    let used = false;
    busy = true; tried = true; failed.hidden = true; state('idle');
    try {
      if (!navigator.onLine) { fail(OFFLINE); return; }
      if (!values()['token'] && performance.now() - asked > PATIENCE) dropCheck();
      const result = (await start())(values());
      if ('fields' in result) { showErrors(result.fields); return; }
      verdicts = []; showErrors({});
      state('sending'); said.textContent = 'Sending.'; button.setAttribute('aria-disabled', 'true');
      for (const field of fields) field.readOnly = true;
      let reply: ContactReply | null = null;
      used = true;
      try {
        const answer = await fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(result.data), signal: AbortSignal.timeout(30_000) });
        if (answer.status === 429) reply = { error: 'rate_limited' };
        else { const body: unknown = await answer.json(); if (isReply(body)) reply = body; }
      } catch { /* no connection, no answer in time, or not our endpoint's words: said below */ }
      if (reply?.ok) {
        state('sent'); note.hidden = true; sent.hidden = false; tried = false;
        one('.sent-to', sent).textContent = result.data.email;
        note.reset(); said.textContent = ''; one('h2', sent).focus();
      } else if (reply?.error === 'invalid' && reply.fields) {
        const { token, ...about } = reply.fields, now = values(); // the check is run again anyway, so its own error does not stand
        verdicts = Object.entries(about).map(([name, text]) => ({ name, text, value: now[name] ?? '' }));
        state('failed'); showErrors({ ...about, ...(token && { token }) });
      }
      else fail(reply ? WHY[reply.error] : NO_ANSWER);
    } catch { fail('This page could not load a part it needs, so nothing was sent. What you wrote is still here. Check your connection and send again.'); }
    finally {
      busy = false; button.removeAttribute('aria-disabled');
      for (const field of fields) field.readOnly = false;
      if (used) { dropCheck(); if (navigator.onLine) void startCheck(); }
    }
  }

  one('[data-again]', sent).addEventListener('click', () => { state('idle'); sent.hidden = true; note.hidden = false; one('#name', note).focus(); });
}
