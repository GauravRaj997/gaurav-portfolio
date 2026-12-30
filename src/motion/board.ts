// IGRI, working. The organiser's form changes one result; the project's own rule (src/mechanisms/igri.ts) ranks the teams again.
// The same numbers appear on three plates: the table, the sum behind it, and the rows behind that.
import { gsap } from 'gsap';
import { leaderboard, LIMITS, type MatchResult, nth, pointsForPlace, refusal, SAMPLE, saved as savedLine, type Standing, tieBreak, verdict } from '~/mechanisms/igri';
import { all, make, maybe, one } from './dom';
import { EASE, TIME } from './tokens';

type Results = Record<string, MatchResult>;
type Field = keyof MatchResult;
const TEAMS: readonly string[] = SAMPLE.map((s) => s.team);
const sample = (): Results => Object.fromEntries(SAMPLE.map((s) => [s.team, { ...s.matches[1] }]));
const of = (r: Results, team: string): MatchResult => { const m = r[team]; if (!m) throw new Error(`No result for ${team}`); return m; };
const rank = (second: Results): Standing[] => leaderboard(SAMPLE.map((s) => ({ team: s.team, matches: [s.matches[0], of(second, s.team)] })));
const same = (a: Results, b: Results) => TEAMS.every((t) => of(a, t).placement === of(b, t).placement && of(a, t).kills === of(b, t).kills);

/** What the visitor saved. Kept outside, so that another layout does not lose it. */
let saved = sample(), draft = sample(), team = 'Charlie', refused: string[] = [], landed = '', tied = '';
/** The standings before the last save: where every team came from. */
let earlier: Standing[] = rank(saved);
/** The save that is on its way to the rows, by number; 0 is none. A reset or a later save makes an earlier one stale. */
let flight = 0, flights = 0;
/** Whose save it is, and the standings it leaves behind. */
let flying = { team, before: earlier };
/** Points still counting up. Kept outside too: a count begun in the last layout would write its old number over the new table. */
let counts: gsap.core.Tween[] = [];

export interface BoardEvents {
  /** The visitor touched a number: time to show the plate that will use it. */
  onChange(): void;
  /** The save was accepted. Call `write` when the light has carried it to the rows. */
  onSave(write: () => void): void;
  onRefuse(): void;
}

export function board({ still, signal }: { still: boolean; signal: AbortSignal }, events: BoardEvents): void {
  const form = one<HTMLFormElement>('.entry'), body = one('.bd tbody'), rows = new Map(all('tr', body).map((tr) => [tr.dataset['team'] ?? '', tr]));
  const save = one<HTMLButtonElement>('.save', form), reset = one<HTMLButtonElement>('.reset', form), sum = one('.p-logic .sum'), why = one('.why'), stored = one('.p-data tbody');
  const row = (t: string) => { const r = rows.get(t); if (!r) throw new Error(`No row for ${t}`); return r; };
  const give = maybe('.give-kill');
  const dirty = () => !same(draft, saved), untouched = () => same(saved, sample());
  const note = one('.bd-note');
  let table = rank(saved);
  // Another layout took over while a save was travelling: it is written already, so it has arrived.
  if (flight) { flight = 0; earlier = flying.before; const { line, tie } = savedLine(earlier, table, flying.team); landed = line; tied = tie; }

  /** `label`: the middle part is always there; what stands before and after it only where there is room. */
  const line = ([pre, text, post = '']: readonly [string, string, string?], value: string, look = '', was = '') => { const div = make('div', look), dt = make('dt'); dt.append(make('span', 'of', pre), text, make('span', 'of', post)); if (was) dt.append(make('small', '', was)); div.append(dt, make('dd', '', value)); return div; };

  /** The plate behind: this team's points, as the rule adds them up, from the numbers on the form. */
  function drawSum() {
    const d = of(draft, team), first = SAMPLE.find((s) => s.team === team)?.matches[0], place = pointsForPlace(d.placement), next = rank(draft);
    if (!first) return;
    const before = pointsForPlace(first.placement) + first.kills, was = of(saved, team);
    sum.replaceChildren(
      line(['Match 2, ', `${nth(d.placement)} place`], String(place), d.placement === was.placement ? '' : 'new', d.placement === was.placement ? '' : `was ${nth(was.placement)}`),
      line(['Match 2, ', `${d.kills} ${d.kills === 1 ? 'kill' : 'kills'}`], `+ ${d.kills}`, d.kills === was.kills ? '' : 'new', d.kills === was.kills ? '' : `was ${String(was.kills)}`),
      line(['', 'Match 1', ' total'], `+ ${before}`),
      line([`${team} `, 'overall'], String(place + d.kills + before), 'total', of(draft, team).kills + place === of(saved, team).kills + pointsForPlace(was.placement) ? '' : `was ${String(pointsForPlace(was.placement) + was.kills + before)}`),
    );
    const taken = TEAMS.find((t) => t !== team && of(draft, t).placement === d.placement);
    const pair = next.findIndex((r, i) => i > 0 && r.points === next[i - 1]?.points), upper = next[pair - 1], lower = next[pair];
    const text = refused.length ? `${refusal(TEAMS.map((t) => of(draft, t))) ?? ''} ${refused.join(' and ')} are both ${nth(of(draft, refused[0] ?? team).placement)}.`
      : flight ? 'Looking for two teams on one place, then writing all four rows.'
      : dirty() ? (taken ? `${taken} is ${nth(d.placement)} already. Save it and see what the database says.` : `${verdict(table, next, team)} Save to move the table.`)
      : landed ? `${landed}${tied ? ` ${tied}` : ''}`
      : untouched() && why.closest('.entry') ? `This one runs. Give ${team} another kill in match 2, then save.`
      : upper && lower ? `${upper.team} and ${lower.team} are level on ${lower.points}. ${tieBreak(upper, lower)}` : 'No ties. Points alone decide the order.';
    if (why.textContent !== text) why.textContent = text;
    why.classList.toggle('no', refused.length > 0);
  }
  /** The plate behind that: the four stored rows of match 2. */
  function drawRows(fresh = false) {
    stored.replaceChildren(...[...TEAMS].sort((a, b) => of(saved, a).placement - of(saved, b).placement).map((t) => {
      const m = of(saved, t), old = of(sample(), t), tr = make('tr', old.placement === m.placement && old.kills === m.kills ? '' : 'new'), th = make('th', '', `Team ${t}`);
      th.scope = 'row'; tr.append(th, make('td', '', nth(m.placement)), make('td', '', String(m.kills)));
      return tr;
    }));
    if (fresh && !still) gsap.fromTo(all('tr', stored), { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: TIME.settle, stagger: .07, ease: EASE.arrive, clearProps: 'clipPath' });
  }

  function draw() {
    one('.entry-who span', form).textContent = `Team ${team}`;
    for (const step of all('.step', form)) {
      const field = step.dataset['field'] as Field, v = of(draft, team)[field], out = one('output', step), text = field === 'kills' ? String(v) : nth(v);
      step.setAttribute('aria-label', `Team ${team}, ${field === 'kills' ? 'kills' : 'place'} in match 2`);
      if (out.textContent !== text) out.textContent = text;
      step.classList.toggle('new', v !== of(saved, team)[field]); step.classList.toggle('no', field === 'placement' && refused.includes(team));
      for (const b of all<HTMLButtonElement>('button', step)) {
        const by = Number(b.dataset['by']);
        b.setAttribute('aria-label', `${by > 0 ? 'More' : 'Fewer'} ${field === 'kills' ? 'kills' : 'places down'}`.replace('More places down', 'One place lower').replace('Fewer places down', 'One place higher'));
        b.setAttribute('aria-disabled', String(v === LIMITS[field][by > 0 ? 1 : 0]));
      }
    }
    const state = refused.length ? 'Refused' : flight ? 'Saving' : dirty() ? 'Not saved yet' : landed ? 'Saved' : '', tag = one('.entry-state', form);
    if (tag.textContent !== state) tag.textContent = state;
    form.dataset['state'] = state;
    const next = rank(draft);
    for (const [t, tr] of rows) { const now = table.find((r) => r.team === t)?.points, then = next.find((r) => r.team === t)?.points, cell = one('.bd-p', tr); if (dirty() && now !== then) cell.dataset['next'] = String(then); else delete cell.dataset['next']; }
    const done = landed && !dirty() ? landed : note.dataset['rule'] ?? '';
    if (note.textContent !== done) note.textContent = done;
    note.classList.toggle('done', Boolean(landed) && !dirty());
    // Where a team came from stays beside its name until the next change.
    for (const [t, tr] of rows) { const from = earlier.findIndex((r) => r.team === t), to = table.findIndex((r) => r.team === t), mark = one('.bd-move', tr), text = landed && !dirty() && from !== to ? `from ${nth(from + 1)}` : ''; if (mark.textContent !== text) mark.textContent = text; mark.classList.toggle('up', to < from); }
    save.classList.toggle('ready', dirty()); reset.hidden = untouched() && !dirty();
    for (const [t, tr] of rows) {
      const pick = one('.bd-pick', tr);
      tr.classList.toggle('on', t === team); tr.classList.toggle('no', refused.includes(t)); pick.setAttribute('aria-pressed', String(t === team));
    }
    drawSum();
  }

  /** The new ranking takes its places. A row that gains is lifted over the others; those it passes slide under it. */
  function settle() {
    const before = table, tops = new Map([...rows].map(([t, tr]) => [t, tr.offsetTop + Number(gsap.getProperty(tr, 'y'))])) /* also when it is still on its way from the last change */;
    table = rank(saved); for (const c of counts) c.kill(); counts = [];
    table.forEach((r, i) => {
      const tr = row(r.team), old = before.find((b) => b.team === r.team) ?? r, set = (cell: string, text: string) => { one(cell, tr).textContent = text; };
      body.append(tr); set('.bd-no', String(i + 1)); set('.bd-k', String(r.kills)); set('.bd-b', `#${r.best}`); set('.bd-p', String(r.points));
      if (still || old.points === r.points) return;
      const n = { v: old.points }, cell = one('.bd-p', tr);
      counts.push(gsap.to(n, { v: r.points, duration: TIME.settle, ease: EASE.settle, onUpdate: () => { cell.textContent = String(Math.round(n.v)); } }));
    });
    if (still) return;
    for (const [t, tr] of rows) {
      gsap.killTweensOf(tr); gsap.set(tr, { clearProps: 'transform,zIndex' });
      const dy = (tops.get(t) ?? 0) - tr.offsetTop;
      if (!dy) continue;
      const up = dy > 0;
      gsap.fromTo(tr, { y: dy, zIndex: up ? 2 : 1 }, { y: 0, duration: TIME.rows, ease: EASE.drop, clearProps: 'transform,zIndex' });
      if (up) gsap.fromTo(tr, { '--up': 0 }, { '--up': 1, duration: TIME.rows / 2, yoyo: true, repeat: 1, ease: EASE.settle });
    }
  }

  for (const [t, tr] of rows) {
    const pick = one<HTMLButtonElement>('.bd-pick', tr); pick.disabled = false;
    pick.addEventListener('click', () => { team = t; landed = ''; draw(); }, { signal });
  }
  for (const step of all('.step', form)) for (const b of all('button', step)) b.addEventListener('click', () => {
    const field = step.dataset['field'] as Field, m = of(draft, team), v = m[field] + Number(b.dataset['by']), [min, max] = LIMITS[field];
    if (v < min || v > max) return;
    m[field] = v; refused = []; landed = ''; form.classList.remove('invite'); draw(); events.onChange();
  }, { signal });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (flight && !dirty()) return; // it is being saved
    if (!dirty()) { why.textContent = 'Nothing to save yet. Change a place or a kill first.'; events.onChange(); return; }
    if (refusal(TEAMS.map((t) => of(draft, t)))) { // the whole save is refused and the draft is kept, as in the product
      const places = TEAMS.map((t) => of(draft, t).placement), twice = places.find((p, i) => places.indexOf(p) !== i);
      refused = TEAMS.filter((t) => of(draft, t).placement === twice); draw(); events.onRefuse();
      return;
    }
    flying = { team, before: table }; saved = structuredClone(draft); refused = []; const trip = flight = ++flights; draw();
    events.onSave(() => {
      if (trip !== flight) return;
      flight = 0; earlier = table; settle(); drawRows(true); ({ line: landed, tie: tied } = savedLine(earlier, table, flying.team)); draw();
    });
  }, { signal });
  reset.addEventListener('click', () => { saved = sample(); draft = sample(); refused = []; landed = ''; flight = 0; settle(); drawRows(); draw(); save.focus({ preventScroll: true }); }, { signal });

  // The same step as the plus on the form, for whoever reads the words first. The keyboard goes on from there.
  give?.addEventListener('click', () => { const plus = one<HTMLButtonElement>('.step[data-field=kills] [data-by="1"]', form); plus.focus({ preventScroll: true }); plus.click(); }, { signal });
  settle(); drawRows(); draw();
}
