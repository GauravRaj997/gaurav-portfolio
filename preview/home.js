import { claims } from './data.js';
import { verify } from './chain.js';
import { mount } from './seal.js';
import { generateSchedule, toTime, gate } from './mechanisms.js';
const $ = (s, r = document) => r.querySelector(s);

/* claims */
const list = $('#claims'), verdict = $('#verdict');
const headSeal = mount($('#head-seal'), claims.at(-1).link);
const items = claims.map((c) => {
  const li = document.createElement('li');
  li.innerHTML = `<div class="seal"></div><span class="link" aria-hidden="true"></span><div><label class="vh" for="c${c.seq}">Claim ${c.seq}</label><textarea id="c${c.seq}" rows="1" spellcheck="false" maxlength="220"></textarea><div class="meta small"><a></a><span class="say"></span><button class="plain undo" hidden>Restore line ${c.seq}</button><button class="plain edit" aria-label="Change claim ${c.seq}">Change</button><button class="plain cut-btn" aria-label="Remove claim ${c.seq}">Remove</button></div></div>`;
  const text = $('textarea', li), a = $('a', li);
  text.value = c.data.text; a.href = c.data.source; a.textContent = `Source: ${c.label}`;
  list.append(li);
  const it = { c, li, text, gone: false, seal: mount($('.seal', li), c.hash, { density: 0.55 }), say: $('.say', li), undo: $('.undo', li) };
  text.addEventListener('input', () => { text.value = text.value.replace(/\n/g, ' '); check(); });
  it.undo.onclick = () => { text.value = c.data.text; check(); text.focus(); };
  $('.edit', li).onclick = () => { text.focus(); text.setSelectionRange(text.value.length, text.value.length); };
  $('.cut-btn', li).onclick = () => { it.gone = true; li.hidden = true; check(); restoreAll.focus(); };
  return it;
});
const restoreAll = Object.assign(document.createElement('button'), { className: 'plain', textContent: 'Restore all five', hidden: true });
verdict.after(restoreAll);
restoreAll.onclick = () => { for (const i of items) { i.gone = false; i.li.hidden = false; i.text.value = i.c.data.text; } check(); items[0].text.focus(); };

const grow = (t) => { if (CSS.supports('field-sizing', 'content')) return; t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; };
/** share of the line that differs, ignoring what is unchanged at both ends */
const change = (a, b) => { let i = 0, j = 0; const n = Math.min(a.length, b.length); while (i < n && a[i] === b[i]) i++; while (j < n - i && a.at(-1 - j) === b.at(-1 - j)) j++; return (Math.max(a.length, b.length) - i - j) / a.length; };
let run = 0, talk;
async function check(first) {
  const mine = ++run, live = items.filter((i) => !i.gone);
  const { problems, hashes, head } = await verify('portfolio', { rows: live.map((i) => ({ ...i.c, data: { ...i.c.data, text: i.text.value } })), counter: claims.length });
  if (mine !== run) return;
  const has = (seq, p) => problems.some((x) => x.seq === seq && x.problem === p);
  live.forEach((i, n) => {
    const bad = has(i.c.seq, 'hash_mismatch'), amount = change(i.c.data.text, i.text.value);
    i.seal.current(hashes[i.c.seq], !bad);
    i.li.className = bad ? (amount > 0.35 ? 'd3' : amount > 0.12 ? 'd2' : 'd1') : '';
    const next = live[n + 1];
    if (next && has(next.c.seq, 'row_link_mismatch')) i.li.classList.add('cut');
    i.say.textContent = bad ? `Altered. Sealed as ${i.c.hash.slice(0, 7)}, now reads ${hashes[i.c.seq].slice(0, 7)}.` : has(i.c.seq, 'row_link_mismatch') ? 'Does not follow the line before it. Something was removed.' : '';
    i.undo.hidden = !bad; grow(i.text);
  });
  headSeal.current(head, problems.length === 0);
  restoreAll.hidden = problems.length === 0;
  verdict.classList.toggle('bad', problems.length > 0);
  const msg = problems.length === 0 ? 'All five lines match their seals.' : problems.map((p) => p.problem === 'hash_mismatch' ? `Line ${p.seq} was altered.` : p.problem === 'rows_missing_at_end' ? 'A line is missing from the end.' : `The link before line ${p.seq} is broken.`).join(' ');
  clearTimeout(talk); talk = setTimeout(() => { verdict.textContent = msg; }, first ? 0 : 350);
}
document.fonts.ready.then(() => check(true));

/* mutants: 201 caught, 9 harmless, 3 gaps */
$('#mutants').innerHTML = '<i></i>'.repeat(201) + '<i class="eq"></i>'.repeat(9) + '<i class="gap"></i>'.repeat(3);

/* winter arc */
const day = $('#day'), leave = $('#leave'), back = $('#back');
function drawDay() {
  $('#leave-o').textContent = toTime(+leave.value); $('#back-o').textContent = toTime(+back.value);
  const plan = generateSchedule({ wakeTime: '05:15', leaveHomeTime: toTime(+leave.value), returnHomeTime: toTime(+back.value), bedTime: '22:30' });
  if (!day.children.length) day.innerHTML = plan.map((i) => `<li data-id="${i.id}"><time></time> <span>${i.label}</span></li>`).join('');
  const room = 150 / Math.max(600, day.clientWidth - 112); let level = -1, nextX = Infinity;
  [...plan].reverse().forEach((i) => {
    const li = $(`[data-id="${i.id}"]`, day), x = (i.min - 300) / 1080;
    level = nextX - x < room ? level + 1 : 0; nextX = x;
    li.style.setProperty('--x', x); li.style.setProperty('--l', level); $('time', li).textContent = i.time;
  });
  const order = plan.map((i) => $(`[data-id="${i.id}"]`, day));
  if (order.some((li, n) => day.children[n] !== li)) day.append(...order);
}
leave.oninput = back.oninput = drawDay; addEventListener('resize', drawDay); drawDay();

/* medread */
const samples = {
  'A clear prescription': 'Sample Clinic\nDr. A Example, MBBS\nReg. No. 00000   Date 12/09/2026\nRx\nTab Paracetamol 650 mg twice daily x 3 days',
  'A shopping list': 'Two litres of milk, a dozen eggs, bread, washing powder, and something nice for Sunday lunch',
  'A smudged scan': '~| .: rn ;; 1l| -- ,, tl. ^ || ;. rx1 _~ .. |/ 0o ::',
  'A blank page': '',
};
$('#pick').innerHTML = Object.keys(samples).map((k, i) => `<label><input type="radio" name="page" value="${k}"${i ? '' : ' checked'}><span>${k}</span></label>`).join('');
const conf = $('#conf'), words = { BLANK_PAGE: 'Stopped: no text to read.', GIBBERISH_TEXT: 'Stopped: mostly noise, not words.', NOT_A_PRESCRIPTION: 'Stopped: readable, but not a prescription.', LOW_CONFIDENCE: 'Stopped: not sure enough. A person checks it.' };
function drawGate() {
  const key = $('#pick input:checked').value, c = conf.value / 100, r = gate(samples[key], c);
  $('#conf-o').textContent = c.toFixed(2); $('#sample').textContent = samples[key] || '(nothing on the page)';
  [...$('#track').children].forEach((li, i) => { li.className = r.stop === i ? 'stop' : r.stop === null || i < r.stop ? 'pass' : ''; });
  const out = r.stop === null ? 'Passed. The result is shown and can be downloaded.' : words[r.reason];
  if ($('#outcome').textContent !== out) $('#outcome').textContent = out;
}
$('#pick').onchange = conf.oninput = drawGate; drawGate();
