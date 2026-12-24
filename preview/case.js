import { seal, verify, rowHash, nextLink, genesis } from './chain.js';
import { mount } from './seal.js';
const $ = (s) => document.querySelector(s), NS = 'qa-sentinel';
const data = [['GET /cart', 'allowed'], ['POST /order', 'blocked'], ['GET /admin', 'blocked'], ['GET /help', 'allowed']].map(([subject, decision]) => ({ subject, decision }));
const clean = await seal(NS, data);
const copy = () => structuredClone(clean);
const forged = { subject: 'POST /order', decision: 'allowed' };
const attacks = {
  'Leave them alone': [(c) => c, 'Every record matches its hash, and every link follows the one before.'],
  'Edit a record': [(c) => { c.rows[1].data = forged; return c; }, 'The blocked order now says allowed, but its stored hash was made from the old words.'],
  'Edit it and fix its hash': [async (c) => { c.rows[1].data = forged; c.rows[1].hash = await rowHash(2, forged); return c; }, 'A smarter forgery. The record agrees with itself again, but its link was made from the old hash.'],
  'Delete a record': [(c) => { c.rows.splice(1, 1); return c; }, 'Record 3 still links to record 2, which is no longer there.'],
  'Delete the last one': [(c) => { c.rows.pop(); return c; }, 'Nothing follows it, so no link breaks. SQLite’s row counter still remembers that a fourth record existed.'],
  'Rewrite everything': [async (c) => { const n = await seal(NS, data.map((d, i) => (i === 1 ? forged : d))); return { ...n, counter: c.counter }; }, 'This one gets through. If every hash and link is recomputed, nothing inside the database can tell. Catching it needs a copy of the last link kept somewhere else, which is not built.'],
};
$('#recs').innerHTML = data.map((_, i) => `<div class="rec"><div class="seal"></div><p></p><p class="bad"></p></div>`).join('');
const recs = [...document.querySelectorAll('.rec')].map((el, i) => ({ el, seal: mount(el.querySelector('.seal'), clean.rows[i].hash, { density: 0.7 }) }));
$('#attacks').innerHTML = Object.keys(attacks).map((k, i) => `<label><input type="radio" name="atk" value="${k}"${i ? '' : ' checked'}><span>${k}</span></label>`).join('');
async function show() {
  const [attack, why] = attacks[$('#attacks input:checked').value];
  const c = await attack(copy()), { problems, hashes } = await verify(NS, c);
  recs.forEach(({ el, seal: s }, i) => {
    const row = c.rows.find((r) => r.seq === i + 1), [text, bad] = el.querySelectorAll('p');
    el.classList.toggle('gone', !row);
    const d = row?.data ?? data[i];
    text.textContent = row ? `${i + 1}. ${d.subject} was ${d.decision}` : `${i + 1}. Deleted`;
    const mine = problems.filter((p) => p.seq === i + 1);
    bad.textContent = mine.map((p) => (p.problem === 'hash_mismatch' ? 'Hash does not match' : 'Link does not match')).join('. ');
    if (row) { if (mine.some((p) => p.problem === 'hash_mismatch')) s.current(hashes[i + 1], false); else s.reset(row.hash); }
  });
  const r = $('#report'); r.classList.toggle('bad', problems.length > 0);
  r.textContent = problems.length === 0 ? 'No problems found.' : problems.map((p) => (p.problem === 'rows_missing_at_end' ? 'Caught: a record is missing from the end.' : p.problem === 'hash_mismatch' ? `Caught: record ${p.seq} does not match its hash.` : `Caught: record ${p.seq} does not follow the record before it.`)).join(' ');
  $('#why').textContent = why;
}
$('#attacks').onchange = show; show();

// tools/check-boundaries/index.ts, PACKAGES, at ef7f6a8
const P = { schema: [], store: ['schema'], evidence: ['schema', 'store'], policy: ['schema', 'store'], 'runner-api': ['schema'], 'runner-playwright': ['runner-api', 'policy', 'evidence', 'schema'], core: ['schema', 'store', 'evidence', 'policy', 'runner-api'], cli: ['core'], api: ['core'], dashboard: [], 'adapter-mcp': ['core'], 'adapter-claude-code': [], 'ai-assist': ['schema'] };
const outside = { schema: 'zod', store: 'better-sqlite3' }, note = { dashboard: 'It talks to the API over HTTP only.', 'adapter-claude-code': 'It relies on the command line’s JSON output only.' };
const layers = [['cli', 'api', 'dashboard', 'adapter-mcp', 'adapter-claude-code'], ['core', 'runner-playwright', 'ai-assist'], ['evidence', 'policy', 'runner-api'], ['store'], ['schema']];
const box = $('#pkgs');
box.innerHTML = layers.map((l) => `<div class="row">${l.map((p) => `<button type="button" aria-pressed="false" data-p="${p}" class="${outside[p] ? 'built' : ''}">${p}<span class="vh">${outside[p] ? ', built' : ', planned'}</span></button>`).join('')}</div>`).join('');
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
box.onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const p = b.dataset.p, by = Object.keys(P).filter((k) => P[k].includes(p)), may = [...P[p]];
  box.classList.add('sel');
  for (const x of box.querySelectorAll('button')) { x.setAttribute('aria-pressed', x === b); x.classList.toggle('may', may.includes(x.dataset.p)); x.classList.toggle('by', by.includes(x.dataset.p)); }
  const uses = [...may, ...(outside[p] ? [outside[p]] : [])];
  $('#explain').textContent = `${p} may import ${uses.length ? list(uses) : 'no other package'}. ${note[p] ?? ''} ${by.length ? `${list(by)} may import it.` : 'Nothing may import it.'}`;
};
box.querySelector('[data-p=store]').click();
