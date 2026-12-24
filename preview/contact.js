import { sha256 } from './chain.js';
import { mount } from './seal.js';
const $ = (s) => document.querySelector(s), f = $('#f'), send = $('#send'), result = $('#result');
const rules = {
  name: (v) => (v.trim() ? '' : 'Enter your name.'),
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Enter an email address I can reply to, like name@example.com.'),
  subject: (v) => (v.trim() ? '' : 'Enter a subject.'),
  message: (v) => (v.trim().length >= 10 ? '' : 'Write at least a sentence.'),
};
const check = (n) => { const m = rules[n](f[n].value); $(`#${n}-e`).textContent = m; f[n].setAttribute('aria-invalid', !!m); m ? f[n].setAttribute('aria-describedby', `${n}-e`) : f[n].removeAttribute('aria-describedby'); return !m; };
const text = () => JSON.stringify(['name', 'email', 'subject', 'message'].map((n) => f[n].value.trim()));
const start = await sha256(text()), seal = mount($('#receipt'), start);
const stamp = async () => { const h = await sha256(text()); seal.reset(h); $('#hash').textContent = h; };
$('#hash').textContent = start;
f.addEventListener('input', (e) => { stamp(); if (e.target.getAttribute('aria-invalid') === 'true') check(e.target.name); });
const states = {
  empty: () => {},
  invalid: () => Object.keys(rules).map(check),
  sending: () => { send.disabled = true; send.textContent = 'Sending message'; },
  sent: () => { result.className = 'result ok'; result.textContent = 'Message sent. I’ll reply to the address you gave. Keep the seal if you want a record of it.'; },
  failed: () => { result.className = 'result no'; result.textContent = 'The message was not sent because the mail service did not answer. Your text is still here, so try again in a minute.'; },
};
const set = (k) => { send.disabled = false; send.textContent = 'Send message'; result.className = 'result'; result.textContent = ''; for (const n in rules) { $(`#${n}-e`).textContent = ''; f[n].removeAttribute('aria-invalid'); } states[k](); for (const b of document.querySelectorAll('#states button')) b.setAttribute('aria-pressed', b.dataset.k === k); };
$('#states').innerHTML = Object.keys(states).map((k) => `<button class="plain" data-k="${k}" style="margin-right:1.1rem">${k}</button>`).join('');
$('#states').onclick = (e) => { const b = e.target.closest('button'); if (b) set(b.dataset.k); };
set('empty');
f.onsubmit = (e) => { e.preventDefault(); const bad = Object.keys(rules).filter((n) => !check(n)); if (bad.length) { f[bad[0]].focus(); return; } result.className = 'result no'; result.textContent = 'This is a design preview with no mail service behind it, so nothing was sent.'; };
