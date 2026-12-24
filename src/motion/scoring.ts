// IGRI's scoring, working. Lives on the logic plate: change match 2, save, and the real rule ranks the teams again.
// The rule itself is src/mechanisms/igri.ts; nothing here adds points up or decides an order.
import { gsap } from 'gsap';
import { leaderboard, LIMITS, type MatchResult, refusal, SAMPLE, type Standing } from '~/mechanisms/igri';
import { all, make, one, pick } from './dom';
import { EASE, TIME } from './tokens';
import type { Xray } from './xray';

type Results = Record<string, MatchResult>;
type Field = keyof MatchResult;
type Rect = readonly [x: number, y: number, w: number, h: number];

const TEAMS: readonly string[] = SAMPLE.map((s) => s.team);
const nth = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const sample = (): Results => Object.fromEntries(SAMPLE.map((s) => [s.team, { ...s.matches[1] }]));
const of = (r: Results, team: string): MatchResult => { const m = r[team]; if (!m) throw new Error(`No result for ${team}`); return m; };
const rank = (second: Results): Standing[] => leaderboard(SAMPLE.map((s) => ({ team: s.team, matches: [s.matches[0], of(second, s.team)] })));
const same = (a: Results, b: Results) => TEAMS.every((t) => of(a, t).placement === of(b, t).placement && of(a, t).kills === of(b, t).kills);

/** Which rule put a above b, once their points are equal. */
const tieBreak = (a: Standing, b: Standing) => (a.kills !== b.kills ? `Most kills decides, ${a.kills} to ${b.kills}.`
  : a.best !== b.best ? `Best finish decides, ${nth(a.best)} over ${nth(b.best)}.`
  : a.last !== b.last ? `Last match decides, ${a.last} to ${b.last}.` : 'Level on every rule.');

/** What a save did, told from the changed team that moved furthest. `tie` is the lower row of a pair it is level with. */
function story(before: readonly Standing[], after: readonly Standing[]): { text: string; tie?: number } | null {
  const moves = after.flatMap((now, to) => {
    const from = before.findIndex((r) => r.team === now.team), was = before[from];
    return was && (was.points !== now.points || was.kills !== now.kills || was.last !== now.last) ? [{ now, was, from, to }] : [];
  }).sort((a, b) => Math.abs(b.from - b.to) - Math.abs(a.from - a.to) || Math.abs(b.now.points - b.was.points) - Math.abs(a.now.points - a.was.points));
  const [m] = moves;
  if (!m) return null;
  const go = m.from === m.to ? `${m.now.team} stays ${nth(m.to + 1)}` : `${m.now.team} goes from ${nth(m.from + 1)} to ${nth(m.to + 1)}`;
  const tie = [m.to, m.to + 1].find((k) => k > 0 && after[k]?.points === after[k - 1]?.points);
  if (tie !== undefined) {
    const upper = pick(after, tie - 1), lower = pick(after, tie);
    return { tie, text: `${go}, level with ${(upper.team === m.now.team ? lower : upper).team} on ${m.now.points}. ${tieBreak(upper, lower)}` };
  }
  const change = m.was.points === m.now.points ? 'as before' : `${m.now.points > m.was.points ? 'up' : 'down'} from ${m.was.points}`;
  return { text: `${go}: ${m.now.points} points, ${change}.` };
}

type Cover = readonly [x: number, w: number, key: 'kills' | 'best' | 'points'];
interface Layout {
  w: number; rows: readonly number[]; h: number; left: number; width: number;
  rule: readonly [Rect, number]; reset: readonly [Rect, number]; save: readonly [Rect, number];
  no: readonly [x: number, w: number, size: number]; team: readonly [number, number, number]; first: readonly [number, number, number]; sum: readonly [number, number, number];
  place: number; kills: number; bracket: number;
  /** Where the table's cells are on the screenshot, and how large its type is. */
  screen: { rows: readonly number[]; h: number; team: readonly [number, number]; cover: readonly Cover[]; size: number; note: readonly [Rect, number] };
}
// In the plate's own units, which are the screenshot's pixels.
const WIDE: Layout = {
  w: 1500, rows: [364, 450, 537, 623], h: 86, left: 43, width: 1414, rule: [[830, 112, 627, 134], 22], reset: [[925, 750, 200, 86], 24], save: [[1140, 750, 317, 86], 26],
  no: [57, 70, 30], team: [135, 215, 26], first: [360, 205, 21], sum: [1125, 332, 24], place: 575, kills: 850, bracket: 826,
  screen: { rows: [365, 451, 537, 623], h: 84, team: [160, 420], cover: [[900, 140, 'kills'], [1080, 140, 'best'], [1250, 200, 'points']], size: 19.5, note: [[830, 134, 627, 60], 24] },
};
const TALL: Layout = {
  w: 780, rows: [626, 756, 886, 1016], h: 130, left: 40, width: 700, rule: [[40, 452, 700, 112], 29], reset: [[40, 330, 210, 108], 32], save: [[266, 330, 474, 108], 34],
  no: [62, 46, 36], team: [112, 150, 34], first: [262, 186, 29], sum: [452, 280, 33], place: 40, kills: 400, bracket: 10,
  screen: { rows: [627, 757, 887, 1017], h: 126, team: [130, 258], cover: [[565, 110, 'kills'], [690, 48, 'best']], size: 29, note: [[40, 146, 700, 62], 30] },
};

interface Stepper { node: HTMLElement; draw(): void }
/** One team's line. `place` and `kills` are the numbers rolling past while `rolling`. */
interface Row { row: HTMLElement; no: HTMLElement; result: HTMLElement; sum: HTMLElement; total: HTMLElement; was: HTMLElement; steppers: Stepper[]; rolling: boolean; place: number; kills: number }

/** What the visitor saved. Kept here so that turning a tablet, which cuts new plates, does not lose it. */
let kept: { saved: Results; draft: Results } | null = null;

export interface Scoring { /** The keys rise out of the plate one after another: that is the invitation. */ nudge(): void }

export function scoring(host: HTMLElement, xr: Xray, { tall, still, signal }: { tall: boolean; still: boolean; signal: AbortSignal }): Scoring {
  const g = tall ? TALL : WIDE, plate = pick(xr.plates, 0), lid = one('.lid', host), img = one<HTMLImageElement>('img', lid), u = (n: number) => `${n / g.w * 100}cqw`;
  const at = <T extends HTMLElement>(n: T, [x, y, w, h]: Rect, size: number): T => { Object.assign(n.style, { left: u(x), top: u(y), width: u(w), height: u(h) }); n.style.setProperty('--s', u(size)); return n; };
  const key = (text: string, look = '') => { const b = make('button', `key ${look}`.trim(), text); b.type = 'button'; return b; };
  let saved = sample(), draft = sample(), table = rank(saved), before: Standing[] | null = null, refused: string[] = [], busy: gsap.core.Timeline | null = null;
  let editing = 'Charlie'; // tall: which team the two steppers belong to
  const untouched = () => same(saved, sample()), dirty = () => !same(draft, saved);
  const standings = () => table.map((r, i) => `${nth(i + 1)} ${r.team}, ${r.points}`).join('. ');

  /* ----- the plate ----- */
  const rule = at(make('p', 'rule'), ...g.rule), reset = at(key('Reset'), ...g.reset), save = at(key('Save result', 'save'), ...g.save);
  const said = make('p', 'vh'); said.setAttribute('role', 'status');
  const bracket = make('i', 'bracket'); bracket.hidden = true;

  const stepper = (field: Field, team: () => string, box: Rect, size: number) => {
    const node = at(make('div', 'stepper'), box, size), out = make('output'), name = field === 'kills' ? 'kills' : 'place';
    node.setAttribute('role', 'group');
    const keys = ([-1, 1] as const).map((by) => {
      const b = key(by < 0 ? '\u2212' : '+');
      b.addEventListener('click', () => {
        const result = of(draft, team()), v = result[field] + by, [min, max] = LIMITS[field];
        if (v < min || v > max) return;
        result[field] = v; refused = []; draw();
      });
      return { b, by };
    });
    node.append(pick(keys, 0).b, out, pick(keys, 1).b);
    return { node, draw() {
      const t = team(), v = of(draft, t)[field], text = field === 'kills' ? String(v) : nth(v);
      node.setAttribute('aria-label', `${t}, ${name} in match 2`);
      for (const { b, by } of keys) { b.setAttribute('aria-label', `${t}, ${name}, ${by > 0 ? 'plus' : 'minus'} one`); b.setAttribute('aria-disabled', String(v === LIMITS[field][by > 0 ? 1 : 0])); }
      if (out.textContent !== text) out.textContent = text;
      node.classList.toggle('changed', v !== of(saved, t)[field]); node.classList.toggle('no', field === 'placement' && refused.includes(t));
    } };
  };

  const rows = new Map<string, Row>(SAMPLE.map(({ team, matches: [first] }) => {
    const row = make(tall ? 'button' : 'div', 'srow'), part = (name: string, [x, w, size]: readonly [number, number, number]) => { const n = at(make('span', `s-${name}`), [x - g.left, 0, w, g.h], size); row.append(n); return n; };
    const no = part('no', g.no), label = part('team', g.team), result = part('first', g.first), sum = part('sum', g.sum), total = make('span'), was = make('small');
    label.textContent = team; sum.append(total, was);
    const steppers = tall ? [] : [stepper('placement', () => team, [g.place - g.left, 0, 252, g.h], 27), stepper('kills', () => team, [g.kills - g.left, 0, 252, g.h], 27)];
    if (row instanceof HTMLButtonElement) { row.type = 'button'; row.addEventListener('click', () => { editing = team; draw(); }); }
    else result.textContent = `${nth(first.placement)}, ${first.kills} kills`;
    for (const s of steppers) sum.before(s.node);
    return [team, { row, no, result, sum, total, was, steppers, rolling: false, place: 0, kills: 0 }];
  }));
  const rowOf = (team: string) => { const r = rows.get(team); if (!r) throw new Error(`No row for ${team}`); return r; };
  const editors = tall ? [stepper('placement', () => editing, [g.place, 158, 340, 108], 38), stepper('kills', () => editing, [g.kills, 158, 340, 108], 38)] : [];
  const heads = tall ? [at(make('p', 'cell plain b'), [40, 100, 340, 54], 31), at(make('p', 'cell plain b'), [400, 100, 340, 54], 31)] : [];
  const earns = at(make('p', 'cell plain'), [40, 270, 700, 50], 29), list = make('div', 'srows');
  if (tall) { list.setAttribute('role', 'group'); list.setAttribute('aria-label', 'Pick the team to change'); }
  // Reading order follows the eye: on the tall plate the controls come first, then the table.
  if (tall) plate.append(...editors.flatMap((e, i) => [pick(heads, i), e.node]), earns, reset, save, rule, list, bracket, said);
  else plate.append(rule, list, bracket, reset, save, said);

  /* ----- the screen: his screenshot, with the cells that changed set again in its own style ----- */
  const fresh = make('div', 'fresh'), s = g.screen, original = img.alt;
  fresh.hidden = true;
  fresh.append(at(make('b', 'note', 'Recalculated here with sample data'), ...s.note));
  const cells = s.rows.map((y) => {
    const name = at(make('span', 'crop'), [s.team[0], y, s.team[1], s.h], s.size), values = s.cover.map(([x, w, k]) => ({ k, n: at(make('span', k), [x, y, w, s.h], s.size) }));
    fresh.append(name, ...values.map((v) => v.n));
    return { name, values };
  });
  lid.append(fresh);
  const drawScreen = () => {
    fresh.hidden = untouched();
    img.alt = untouched() ? original : `Leaderboard, recalculated here with sample data: ${table.map((r, i) => `${nth(i + 1)} ${r.team}, ${r.points} points`).join('; ')}`;
    table.forEach((r, i) => {
      const { name, values } = pick(cells, i);
      name.style.backgroundImage = `url("${img.currentSrc || img.src}")`;
      name.style.backgroundPosition = `${u(-s.team[0])} ${u(-pick(s.rows, TEAMS.indexOf(r.team)))}`;
      for (const { k, n } of values) n.textContent = k === 'best' ? `#${r.best}` : String(r[k]);
    });
  };

  /** Everything that depends on the draft; the ranking itself only moves in settle(). */
  function draw() {
    const open = dirty(), no = refused.length > 0, news = before && story(before, table);
    const level = news ? news.tie ?? -1 : table.findIndex((r, i) => i > 0 && r.points === table[i - 1]?.points);
    const upper = table[level - 1], lower = table[level];
    rule.className = `rule${no ? ' no' : open ? ' draft' : level > 0 ? ' lit' : news ? ' news' : ''}`;
    rule.textContent = no ? refusal(TEAMS.map((t) => of(draft, t))) ?? ''
      : open ? 'Not saved yet. The ranking moves when you save.'
      : news ? news.text
      : upper && lower ? `${upper.team} and ${lower.team}: ${lower.points} each. ${tieBreak(upper, lower)}`
      : 'Equal points? Most kills, then best finish, then last match.';
    save.classList.toggle('ready', open); reset.setAttribute('aria-disabled', String(!open && untouched()));
    table.forEach((r, i) => {
      const row = rowOf(r.team), old = before?.find((b) => b.team === r.team), d = of(draft, r.team), m = of(saved, r.team);
      row.no.textContent = String(i + 1);
      if (!row.rolling) row.total.textContent = `${r.points - r.kills} + ${r.kills} = ${r.points}`;
      row.was.textContent = old && old.points !== r.points ? `was ${old.points}` : '';
      row.sum.classList.toggle('moved', row.was.textContent !== '');
      row.row.classList.toggle('no', refused.includes(r.team)); row.row.classList.toggle('tied', !open && !no && level > 0 && (i === level || i === level - 1));
      for (const x of row.steppers) x.draw();
      if (!tall) return;
      row.result.textContent = `${nth(d.placement)}, ${d.kills} ${d.kills === 1 ? 'kill' : 'kills'}`;
      row.result.classList.toggle('changed', d.placement !== m.placement || d.kills !== m.kills);
      row.row.setAttribute('aria-pressed', String(r.team === editing));
    });
    if (tall) {
      const d = of(draft, editing), last = rank(draft).find((r) => r.team === editing)?.last ?? 0;
      for (const e of editors) e.draw();
      pick(heads, 0).textContent = `${editing}, place`; pick(heads, 1).textContent = `${editing}, kills`;
      earns.textContent = `Earns ${last - d.kills} for the place, ${d.kills} for kills`;
    }
    all('.value', plate).forEach((c, i) => { c.classList.toggle('used', TEAMS.some((t) => of(draft, t).placement === i + 1)); });
    // A refusal points at the two teams: a clamp joins their two places.
    bracket.hidden = !no;
    if (no) {
      const y = refused.map((t) => pick(g.rows, table.findIndex((r) => r.team === t)) + g.h / 2), first = Math.min(...y);
      at(bracket, [g.bracket, first, 24, Math.max(...y) - first], 1);
    }
  }

  /** The new ranking takes its places. Rows are re-ordered in the page too; Save and Reset, which hold the focus, stay put. */
  const settle = (next: Results) => {
    const was = table, unit = plate.offsetWidth / g.w;
    before = was; saved = structuredClone(next); draft = structuredClone(next); table = rank(saved); kept = { saved, draft };
    table.forEach((r, i) => {
      const row = rowOf(r.team), from = was.findIndex((o) => o.team === r.team), old = pick(was, from), y = pick(g.rows, i);
      at(row.row, [g.left, y, g.width, g.h], 26); list.append(row.row);
      if (still) return;
      gsap.killTweensOf([row.row, row]); row.rolling = false;
      if (from !== i) {
        const up = i < from; // the one that gained is lifted out and set down; the others slide beneath it
        row.row.style.zIndex = up ? '2' : '1';
        gsap.fromTo(row.row, { y: (pick(g.rows, from) - y) * unit }, { y: 0, duration: TIME.rows, ease: EASE.drop, clearProps: 'transform,zIndex' });
        if (up) gsap.fromTo(row.row, { '--up': 0 }, { '--up': 1, duration: TIME.rows / 2, yoyo: true, repeat: 1, ease: EASE.settle });
      }
      if (old.points !== r.points) {
        row.rolling = true; row.place = old.points - old.kills; row.kills = old.kills;
        gsap.to(row, { place: r.points - r.kills, kills: r.kills, duration: TIME.settle, ease: EASE.settle,
          onUpdate: () => { const a = Math.round(row.place), b = Math.round(row.kills); row.total.textContent = `${a} + ${b} = ${a + b}`; },
          onComplete: () => { row.rolling = false; draw(); } });
      }
    });
    draw(); drawScreen();
  };

  const nudge = () => { if (!still) gsap.fromTo(all('.stepper .key', plate), { '--rise': 0 }, { '--rise': 1, duration: TIME.settle, stagger: .035, ease: EASE.rise, overwrite: true }); };
  save.addEventListener('click', () => {
    if (!dirty()) { said.textContent = ''; requestAnimationFrame(() => { said.textContent = 'Nothing to save yet. Change a place or kills first.'; }); nudge(); return; }
    const no = refusal(TEAMS.map((t) => of(draft, t)));
    if (no) { // the whole save is refused and the draft is kept, as in the product
      const place = TEAMS.map((t) => of(draft, t).placement).find((p, i, list) => list.indexOf(p) !== i) ?? 0;
      refused = TEAMS.filter((t) => of(draft, t).placement === place); if (tall && !refused.includes(editing)) editing = refused[1] ?? editing;
      draw(); said.textContent = `${no} ${refused.join(' and ')} are both ${nth(place)}.`;
      if (!still) { gsap.fromTo(rule, { x: -7 }, { x: 0, duration: TIME.settle, ease: EASE.held, clearProps: 'transform' }); xr.light(null, true); }
      return;
    }
    busy?.progress(1);
    const next = structuredClone(draft), done = () => { busy = null; settle(next); said.textContent = `Saved. ${rule.textContent} ${standings()}.`; };
    if (still) done(); else busy = xr.light(done);
  });
  reset.addEventListener('click', () => {
    if (reset.getAttribute('aria-disabled') === 'true') return;
    busy?.progress(1); refused = [];
    if (untouched()) { draft = sample(); draw(); said.textContent = 'Reset to the original results.'; return; }
    settle(sample()); before = null; draw(); said.textContent = `Reset. ${standings()}.`;
  });

  const earlier = kept;
  settle(sample()); before = null; draw();
  if (earlier) { settle(earlier.saved); draft = earlier.draft; kept = { saved, draft }; if (untouched()) before = null; draw(); }
  signal.addEventListener('abort', () => { kept = { saved, draft }; busy?.kill(); fresh.remove(); img.alt = original; }, { once: true });
  return { nudge };
}
