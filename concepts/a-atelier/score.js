// IGRI's scoring, working. Lives on the logic plate: change match 2, save, and the real rule ranks the teams again.
// The rule itself is leaderboard() in /shared/mechanisms.js; nothing here adds points up or decides an order.
import { leaderboard } from '/shared/mechanisms.js';

const { gsap } = window;
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const nth = (n) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const LIMIT = { placement: [1, 10], kills: [0, 30] };
const SAMPLE = { Bravo: [[1, 7], [1, 10]], Alpha: [[2, 9], [2, 6]], Delta: [[4, 3], [3, 4]], Charlie: [[3, 5], [4, 2]] };
const TEAMS = Object.keys(SAMPLE);
const result = ([placement, kills]) => ({ placement, kills });
const rank = (second) => leaderboard(TEAMS.map((team) => ({ team, matches: [result(SAMPLE[team][0]), second[team]] })));
const sample = () => Object.fromEntries(TEAMS.map((t) => [t, result(SAMPLE[t][1])]));

/** Which rule put a above b, once their points are equal. */
const tieBreak = (a, b) => (a.kills !== b.kills ? `Most kills decides, ${a.kills} to ${b.kills}.`
  : a.best !== b.best ? `Best finish decides, ${nth(a.best)} over ${nth(b.best)}.`
  : a.last !== b.last ? `Last match decides, ${a.last} to ${b.last}.` : 'Level on every rule.');
/** What a save did, told from the changed team that moved furthest: { text, tie } with tie the row it is level with, if any. */
function story(before, after) {
  const place = (t, team) => t.findIndex((r) => r.team === team), was = (r) => before[place(before, r.team)];
  const changed = after.filter((r) => r.points !== was(r).points || r.kills !== was(r).kills || r.last !== was(r).last);
  if (!changed.length) return null;
  const moved = (r) => Math.abs(place(before, r.team) - place(after, r.team)), gain = (r) => Math.abs(r.points - was(r).points);
  const r = changed.sort((a, b) => moved(b) - moved(a) || gain(b) - gain(a))[0], i = place(after, r.team), from = place(before, r.team), old = was(r).points;
  const go = i === from ? `${r.team} stays ${nth(i + 1)}` : `${r.team} goes from ${nth(from + 1)} to ${nth(i + 1)}`;
  const tie = [i, i + 1].find((k) => k && after[k]?.points === after[k - 1].points);
  if (tie) return { tie, text: `${go}, level with ${after[tie === i ? i - 1 : tie].team} on ${r.points}. ${tieBreak(after[tie - 1], after[tie])}` };
  return { text: `${go}: ${r.points} points, ${old === r.points ? 'as before' : `${r.points > old ? 'up' : 'down'} from ${old}`}.` };
}

// In the plate's own units, which are the screenshot's pixels.
const WIDE = {
  w: 1500, rows: [364, 450, 537, 623], h: 86, rule: [830, 112, 627, 134, 22], reset: [925, 750, 200, 86, 24], save: [1140, 750, 317, 86, 26],
  cells: { no: [57, 70, 30], team: [135, 215, 26], first: [360, 205, 21], sum: [1125, 332, 24] }, place: 575, kills: 850, bracket: 826,
  // The screen: where the table's cells are, and how large its type is.
  screen: { rows: [365, 451, 537, 623], h: 84, team: [160, 420], cover: [[900, 140, 'kills'], [1080, 140, 'best'], [1250, 200, 'points']], size: 19.5, note: [830, 134, 627, 60, 24] },
};
const TALL = {
  w: 780, rows: [626, 756, 886, 1016], h: 130, rule: [40, 452, 700, 112, 29], reset: [40, 330, 210, 108, 32], save: [266, 330, 474, 108, 34],
  cells: { no: [62, 46, 36], team: [112, 150, 34], first: [262, 186, 29], sum: [452, 280, 33] }, place: 40, kills: 400, bracket: 34,
  screen: { rows: [627, 757, 887, 1017], h: 126, team: [130, 258], cover: [[565, 110, 'kills'], [690, 48, 'best']], size: 29, note: [40, 146, 700, 62, 30] },
};

export function scoring(host, plate, { tall, still, light }) {
  const g = tall ? TALL : WIDE, u = (n) => `${n / g.w * 100}cqw`, lid = host.querySelector('.lid'), img = lid.querySelector('img');
  const at = (n, x, y, w, h, size) => { n.style.cssText = `left:${u(x)};top:${u(y)};width:${u(w)};height:${u(h)};--s:${u(size)}`; return n; };
  let saved = sample(), draft = sample(), table = rank(saved), before = null, refused = [], busy = null;
  let editing = 'Charlie'; // tall: which team the two steppers belong to

  /* ----- the plate ----- */
  const rule = at(el('p', 'rule'), ...g.rule), reset = at(el('button', 'key', 'Reset'), ...g.reset), save = at(el('button', 'key save', 'Save result'), ...g.save);
  const said = el('p', 'vh'); said.setAttribute('role', 'status');
  const bracket = el('i', 'bracket'); bracket.hidden = true;
  reset.type = save.type = 'button';

  const stepper = (field, team, x, y, h, size) => {
    const box = at(el('div', 'stepper'), x, y, tall ? 340 : 252, h, size), out = el('output');
    box.setAttribute('role', 'group');
    const keys = [-1, 1].map((d) => {
      const b = el('button', 'key', d < 0 ? '\u2212' : '+'); b.type = 'button';
      b.addEventListener('click', () => {
        const t = team(), v = draft[t][field] + d, [lo, hi] = LIMIT[field];
        if (v < lo || v > hi) return;
        draft[t][field] = v; refused = []; draw();
      });
      return b;
    });
    box.append(keys[0], out, keys[1]);
    return { box, draw() {
      const t = team(), v = draft[t][field], name = field === 'kills' ? 'kills' : 'place';
      box.setAttribute('aria-label', `${t}, ${name} in match 2`);
      keys.forEach((b, i) => { b.setAttribute('aria-label', `${t}, ${name}, ${i ? 'plus' : 'minus'} one`); b.setAttribute('aria-disabled', String(v === LIMIT[field][i])); });
      const text = field === 'kills' ? String(v) : nth(v);
      if (out.textContent !== text) out.textContent = text;
      box.classList.toggle('changed', v !== saved[t][field]); box.classList.toggle('no', field === 'placement' && refused.includes(t));
    } };
  };

  const rows = Object.fromEntries(TEAMS.map((team) => {
    const row = el(tall ? 'button' : 'div', 'srow'), part = {};
    for (const [k, [x, w, size]] of Object.entries(g.cells)) { part[k] = at(el('span', `s-${k}`), x - 43 * !tall - 40 * tall, 0, w, g.h, size); row.append(part[k]); }
    part.team.textContent = team; part.was = el('small'); part.total = el('span'); part.sum.append(part.total, part.was);
    let steps = [];
    if (tall) { row.type = 'button'; row.addEventListener('click', () => { editing = team; draw(); }); }
    else {
      part.first.textContent = `${nth(SAMPLE[team][0][0])}, ${SAMPLE[team][0][1]} kills`;
      steps = [stepper('placement', () => team, g.place - 43, 0, g.h, 27), stepper('kills', () => team, g.kills - 43, 0, g.h, 27)];
      steps.forEach((s) => part.sum.before(s.box));
    }
    return [team, { row, part, steps }];
  }));
  const editors = tall ? [stepper('placement', () => editing, g.place, 158, 108, 38), stepper('kills', () => editing, g.kills, 158, 108, 38)] : [];
  const heads = tall ? [at(el('p', 'cell plain b'), 40, 100, 340, 54, 31), at(el('p', 'cell plain b'), 400, 100, 340, 54, 31)] : [];
  const earns = tall ? at(el('p', 'cell plain'), 40, 270, 700, 50, 29) : null;
  const list = el('div', 'srows');
  // Reading order follows the eye: on the tall plate the controls come first, then the table.
  if (tall) plate.append(heads[0], editors[0].box, heads[1], editors[1].box, earns, reset, save, rule, list, bracket, said);
  else plate.append(rule, list, bracket, reset, save, said);

  /* ----- the screen: his screenshot, with the cells that changed set again in its own style ----- */
  const fresh = el('div', 'fresh'), s = g.screen, original = img.alt;
  fresh.hidden = true;
  const note = at(el('b', 'note', 'Recalculated here with sample data'), ...s.note);
  fresh.append(note);
  const cells = s.rows.map((y) => {
    const name = at(el('span', 'crop'), s.team[0], y, s.team[1], s.h, s.size), nums = s.cover.map(([x, w, key]) => { const n = at(el('span', key), x, y, w, s.h, s.size); return n; });
    fresh.append(name, ...nums);
    return { name, nums };
  });
  lid.append(fresh);

  const untouched = () => TEAMS.every((t) => saved[t].placement === SAMPLE[t][1][0] && saved[t].kills === SAMPLE[t][1][1]);
  const dirty = () => TEAMS.some((t) => draft[t].placement !== saved[t].placement || draft[t].kills !== saved[t].kills);
  function drawScreen() {
    fresh.hidden = untouched();
    img.alt = untouched() ? original : `Leaderboard, recalculated here with sample data: ${table.map((r, i) => `${nth(i + 1)} ${r.team}, ${r.points} points`).join('; ')}`;
    table.forEach((r, i) => {
      const { name, nums } = cells[i];
      name.style.backgroundImage = `url("${img.currentSrc || img.src}")`;
      name.style.backgroundPosition = `${u(-s.team[0])} ${u(-s.rows[TEAMS.indexOf(r.team)])}`;
      nums.forEach((n, k) => { const key = s.cover[k][2]; n.textContent = key === 'best' ? `#${r.best}` : r[key]; });
    });
  }

  /** Everything that depends on the draft; the ranking itself only moves in settle(). */
  function draw() {
    const open = dirty(), news = before && story(before, table);
    const tie = news ? news.tie ?? -1 : table.findIndex((r, i) => i && r.points === table[i - 1].points);
    rule.className = `rule${refused.length ? ' no' : open ? ' draft' : tie > 0 ? ' lit' : news ? ' news' : ''}`;
    rule.textContent = refused.length ? 'Two teams have the same placement; nothing saved.'
      : open ? 'Not saved yet. The ranking moves when you save.'
      : news ? news.text
      : tie > 0 ? `${table[tie - 1].team} and ${table[tie].team}: ${table[tie].points} each. ${tieBreak(table[tie - 1], table[tie])}`
      : 'Equal points? Most kills, then best finish, then last match.';
    save.classList.toggle('ready', open); reset.setAttribute('aria-disabled', String(!open && untouched()));
    table.forEach((r, i) => {
      const { row, part, steps } = rows[r.team], place = r.points - r.kills, old = before?.find((b) => b.team === r.team);
      part.no.textContent = i + 1;
      if (!part.rolling) part.total.textContent = `${place} + ${r.kills} = ${r.points}`;
      part.was.textContent = old && old.points !== r.points ? `was ${old.points}` : '';
      part.sum.classList.toggle('moved', Boolean(part.was.textContent));
      row.classList.toggle('no', refused.includes(r.team)); row.classList.toggle('tied', !open && !refused.length && tie > 0 && (i === tie || i === tie - 1));
      steps.forEach((x) => x.draw());
      if (tall) {
        const d = draft[r.team], m = saved[r.team];
        part.first.textContent = `${nth(d.placement)}, ${d.kills} ${d.kills === 1 ? 'kill' : 'kills'}`;
        part.first.classList.toggle('changed', d.placement !== m.placement || d.kills !== m.kills);
        row.setAttribute('aria-pressed', String(r.team === editing));
        row.setAttribute('aria-label', `Change ${r.team}. ${nth(i + 1)}, ${r.points} points. Match 2: ${part.first.textContent}`);
      }
    });
    if (tall) {
      editors.forEach((e) => e.draw()); heads[0].textContent = `${editing}, place`; heads[1].textContent = `${editing}, kills`;
      const { placement, kills } = draft[editing];
      earns.textContent = `Earns ${rank({ ...draft, [editing]: { placement, kills } }).find((r) => r.team === editing).last - kills} for the place, ${kills} for kills`;
    }
    plate.querySelectorAll('.value').forEach((c, i) => c.classList.toggle('used', TEAMS.some((t) => draft[t].placement === i + 1)));
    // A refusal points at the two teams: a clamp joins their two places.
    bracket.hidden = !refused.length;
    if (refused.length) {
      const y = refused.map((t) => g.rows[table.findIndex((r) => r.team === t)] + g.h / 2).sort((a, b) => a - b);
      at(bracket, g.bracket - (tall ? 24 : 0), y[0], 24, y.at(-1) - y[0], 1);
    }
  }

  /** The new ranking takes its places. Rows are re-ordered in the page too; Save and Reset, which hold the focus, stay put. */
  function settle(next) {
    const was = table, unit = plate.offsetWidth / g.w;
    before = was; saved = structuredClone(next); draft = structuredClone(next); table = rank(saved);
    table.forEach((r, i) => {
      const { row, part } = rows[r.team], from = was.findIndex((o) => o.team === r.team), old = was[from];
      at(row, tall ? 40 : 43, g.rows[i], tall ? 700 : 1414, g.h, 26); list.append(row);
      if (still) return;
      gsap.killTweensOf([row, part]); part.rolling = false;
      if (from !== i) {
        const up = i < from; // the one that gained is lifted out and set down; the others slide beneath it
        row.style.zIndex = up ? 2 : 1;
        gsap.fromTo(row, { y: (g.rows[from] - g.rows[i]) * unit }, { y: 0, duration: .85, ease: 'power3.inOut', clearProps: 'transform,zIndex' });
        if (up) gsap.fromTo(row, { '--up': 0 }, { '--up': 1, duration: .42, yoyo: true, repeat: 1, ease: 'power2.out' });
      }
      if (old.points !== r.points) {
        part.rolling = true; part.p = old.points - old.kills; part.k = old.kills;
        gsap.to(part, { p: r.points - r.kills, k: r.kills, duration: .6, ease: 'power2.out', onUpdate() { const a = Math.round(part.p), b = Math.round(part.k); part.total.textContent = `${a} + ${b} = ${a + b}`; }, onComplete() { part.rolling = false; draw(); } });
      }
    });
    draw(); drawScreen();
  }

  function commit(next, words) {
    busy?.progress(1);
    const done = () => { busy = null; settle(next); said.textContent = `${words} ${rule.textContent} ${table.map((r, i) => `${nth(i + 1)} ${r.team}, ${r.points}`).join('. ')}.`; };
    if (still) return done();
    busy = light(done);
  }
  save.addEventListener('click', () => {
    if (!dirty()) { said.textContent = ''; requestAnimationFrame(() => { said.textContent = 'Nothing to save yet. Change a place or kills first.'; }); nudge(); return; }
    const taken = TEAMS.filter((t) => TEAMS.some((o) => o !== t && draft[o].placement === draft[t].placement));
    if (taken.length) { // the whole save is refused and the draft is kept, as in the product
      refused = taken.filter((t) => draft[t].placement === draft[taken[0]].placement); if (tall && !refused.includes(editing)) editing = refused[1];
      draw(); said.textContent = `Two teams have the same placement; nothing saved. ${refused.join(' and ')} are both ${nth(draft[refused[0]].placement)}.`;
      if (!still) { gsap.fromTo(rule, { x: -7 }, { x: 0, duration: .5, ease: 'elastic.out(1.2, .3)', clearProps: 'transform' }); light(null, true); }
      return;
    }
    commit(structuredClone(draft), 'Saved.');
  });
  reset.addEventListener('click', () => {
    if (reset.getAttribute('aria-disabled') === 'true') return;
    busy?.progress(1); refused = [];
    if (untouched()) { draft = sample(); draw(); said.textContent = 'Reset to the original results.'; return; }
    settle(sample()); before = null; draw(); said.textContent = `Reset. ${table.map((r, i) => `${nth(i + 1)} ${r.team}, ${r.points}`).join('. ')}.`;
  });

  /** The keys rise out of the plate one after another: that is the invitation. */
  const nudge = () => { if (!still) gsap.fromTo(plate.querySelectorAll('.stepper .key'), { '--rise': 0 }, { '--rise': 1, duration: .5, stagger: .035, ease: 'back.out(3)', overwrite: true }); };

  settle(sample()); before = null; draw();
  // Handed over by the page that was here before the window changed shape; see relayout() in main.js.
  const kept = sessionStorage.getItem('igri');
  sessionStorage.removeItem('igri');
  if (kept) { const k = JSON.parse(kept); settle(k.saved); draft = k.draft; if (untouched()) before = null; draw(); }
  return { nudge, keep: () => sessionStorage.setItem('igri', JSON.stringify({ saved, draft })) };
}
