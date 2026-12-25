// The contact form. The plate it is on is pressed while sending, seats when the message is accepted, and lifts back with the reason
// when it is not. What the visitor wrote is never cleared by a failure.
import type { ContactErrorCode, ContactReply, FieldErrors, validateContact } from '~/lib/contact';
import { EMAIL } from '~/site';
import { all, one } from '../dom';
import type { Scene } from '../setup';

interface Turnstile { render(box: HTMLElement, options: Record<string, unknown>): string | undefined; reset(id?: string): void }
declare global { interface Window { turnstile?: Turnstile } }

const WHY: Record<ContactErrorCode, string> = {
  invalid: 'Some fields need another look.',
  cross_origin: 'This page could not show where the message came from, so nothing was sent. Reload the page and try again.',
  not_json: 'Something is wrong with this page, not with your message. Nothing was sent. Reload the page and try again.',
  too_large: 'The message is too large to send from here. Shorten it and try again.',
  not_configured: 'This form is not connected yet, so nothing was sent.',
  visitor_check_failed: 'The visitor check did not pass, so nothing was sent. It is running again. Wait for it, then send again.',
  visitor_check_unavailable: 'The visitor check is not answering, so nothing was sent. Try again in a minute.',
  send_failed: 'The mail service did not take the message, so nothing was sent. Try again in a minute.',
  send_timeout: 'The mail service did not answer in time, so your message may already be with me. Please do not send it a second time from here.',
  rate_limited: 'Too many messages came in a short time, so this one was not sent. Wait a little, then send it again.',
};
const NO_ANSWER = 'No answer came back, so I cannot tell whether your message was sent. Check your connection first.';
const isReply = (value: unknown): value is ContactReply => typeof value === 'object' && value !== null && ('ok' in value || 'error' in value);

/** The check's script comes from Cloudflare, and only once somebody starts to write. */
const loadCheck = () => new Promise<Turnstile>((done, fail) => {
  const script = document.createElement('script');
  script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.onload = () => { if (window.turnstile) done(window.turnstile); else fail(new Error('Turnstile did not start')); };
  script.onerror = () => { script.remove(); fail(new Error('Turnstile did not load')); };
  document.head.append(script);
});

export const form: Scene = ({ signal }) => {
  const letter = one('.letter'), note = one<HTMLFormElement>('.note'), sent = one('.sent'), failed = one('.failed'), said = one('.said'), button = one('[type=submit]', note), check = one('#token');
  const fields = all<HTMLInputElement | HTMLTextAreaElement>('input:not([name=token]), textarea', note);
  let validate: Promise<typeof validateContact> | undefined, widget: string | undefined, checking = false, busy = false, tried = false;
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
    said.textContent = count === 0 ? '' : count === 1 ? 'One thing needs another look.' : `${String(count)} things need another look.`;
    if (count && focus) one('.wrong :is(input, textarea, #token)', note).focus();
  };

  const startCheck = async () => {
    if (checking || widget !== undefined) return;
    checking = true;
    try {
      const turnstile = window.turnstile ?? await loadCheck();
      if (signal.aborted) return;
      check.replaceChildren(); // what an earlier run left, after the layout changed
      widget = turnstile.render(check, {
        sitekey: note.dataset['key'], 'response-field-name': 'token', theme: 'light', size: 'flexible',
        callback: () => { if (tried) recheck(); },
        'error-callback': () => { complain('token', 'The visitor check could not finish. Reload the page, or write to me by email.'); return true; },
      });
    } catch { complain('token', 'The visitor check could not load. A blocker may have stopped it. You can write to me by email instead.'); }
    finally { checking = false; }
  };
  const start = () => { validate ??= import('~/lib/contact').then((m) => m.validateContact); void startCheck(); return validate; };

  /** After a first try, what has been put right stops being marked at once. */
  const recheck = () => { void start().then((judge) => { const result = judge(values()); showErrors('fields' in result ? result.fields : {}, false); }); };

  const fail = (text: string) => {
    state('failed');
    const { subject = '', message = '' } = values();
    // ponytail: some mail apps refuse very long links, so a long message goes without its end; it is still in the form
    one<HTMLAnchorElement>('.by-email', failed).href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message.slice(0, 1500))}`;
    one('.why-not', failed).textContent = text;
    failed.hidden = false; said.textContent = ''; failed.scrollIntoView({ block: 'nearest' });
  };

  note.addEventListener('focusin', () => { void start(); }, { signal });
  note.addEventListener('input', () => { if (tried) recheck(); }, { signal });
  note.addEventListener('submit', (e) => { e.preventDefault(); void send(); }, { signal });

  async function send() {
    if (busy) return;
    busy = true; tried = true; failed.hidden = true; state('idle');
    try {
      const result = (await start())(values());
      if ('fields' in result) { showErrors(result.fields); return; }
      showErrors({});
      state('sending'); said.textContent = 'Sending.'; button.setAttribute('aria-disabled', 'true');
      for (const field of fields) field.readOnly = true;
      let reply: ContactReply | null = null;
      try {
        const answer = await fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(result.data), signal: AbortSignal.timeout(30_000) });
        if (answer.status === 429) reply = { error: 'rate_limited' };
        else { const body: unknown = await answer.json(); if (isReply(body)) reply = body; }
      } catch { /* no connection, no answer in time, or not our endpoint's words: said below */ }
      if (reply?.ok) {
        state('sent'); note.hidden = true; sent.hidden = false; tried = false;
        one('.sent-to', sent).textContent = result.data.email;
        note.reset(); said.textContent = ''; one('h2', sent).focus();
      } else if (reply?.error === 'invalid' && reply.fields) { state('failed'); showErrors(reply.fields); }
      else fail(reply ? WHY[reply.error] : NO_ANSWER);
    } catch { fail('This page is missing a part it needs, so nothing was sent. Reload the page and try again.'); }
    finally {
      busy = false; button.removeAttribute('aria-disabled');
      for (const field of fields) field.readOnly = false;
      if (letter.dataset['state'] !== 'idle' && widget !== undefined) window.turnstile?.reset(widget); // a check counts once
    }
  }

  one('[data-again]', sent).addEventListener('click', () => { state('idle'); sent.hidden = true; note.hidden = false; one('#name', note).focus(); }, { signal });
};
