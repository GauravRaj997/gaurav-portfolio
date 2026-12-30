// Ported from IGRI (private repository) at 6c1d892, through concepts/shared/mechanisms.js: the scoring rule in
// supabase/migrations/20260101000000_init.sql, tie-breaks as stated on its leaderboard page, and the refusal in
// app/admin/(panel)/actions.js.

const PLACEMENT_POINTS = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1];

export type MatchResult = { placement: number; kills: number };
/** `matches` is never empty: a team without a result is not ranked here. */
export type TeamResults = { team: string; matches: readonly [MatchResult, ...MatchResult[]] };
export type Standing = { team: string; kills: number; best: number; points: number; last: number };

/** What the page lets a visitor enter. Ten places score; the product itself accepts higher numbers. */
export const LIMITS = { placement: [1, 10], kills: [0, 30] } as const;

export const pointsForPlace = (placement: number): number => PLACEMENT_POINTS[placement - 1] ?? 0;
const points = (m: MatchResult) => pointsForPlace(m.placement) + m.kills;

/** Rows sorted as the site ranks them. */
export function leaderboard(results: readonly TeamResults[]): Standing[] {
  return results
    .map(({ team, matches }) => ({
      team,
      kills: matches.reduce((n, m) => n + m.kills, 0),
      best: Math.min(...matches.map((m) => m.placement)),
      points: matches.reduce((n, m) => n + points(m), 0),
      last: points(matches.at(-1) ?? matches[0]),
    }))
    .sort((a, b) => b.points - a.points || b.kills - a.kills || a.best - b.best || b.last - a.last);
}

const within = (n: number, [min, max]: readonly [number, number]) => Number.isInteger(n) && n >= min && n <= max;

/** Why a whole match cannot be saved, in the product's words where it has them. Null when it can. */
export function refusal(match: readonly MatchResult[]): string | null {
  if (!match.every((r) => within(r.placement, LIMITS.placement) && within(r.kills, LIMITS.kills))) {
    return 'Places go from 1 to 10 and kills from 0 to 30; nothing saved.';
  }
  const places = match.map((r) => r.placement);
  return new Set(places).size === places.length ? null : 'Two teams have the same placement; nothing saved.';
}

/** The sample season in the screenshots: two matches, four teams. */
export const SAMPLE = [
  { team: 'Bravo', matches: [{ placement: 1, kills: 7 }, { placement: 1, kills: 10 }] },
  { team: 'Alpha', matches: [{ placement: 2, kills: 9 }, { placement: 2, kills: 6 }] },
  { team: 'Delta', matches: [{ placement: 4, kills: 3 }, { placement: 3, kills: 4 }] },
  { team: 'Charlie', matches: [{ placement: 3, kills: 5 }, { placement: 4, kills: 2 }] },
] as const satisfies readonly TeamResults[];

/* From here on it is this site speaking, not the product: the same facts, put into words. */

export const nth = (n: number): string => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

/** Which rule put a above b, once their points are equal. */
export const tieBreak = (a: Standing, b: Standing): string => (a.kills !== b.kills ? `Most kills decides, ${a.kills} to ${b.kills}.`
  : a.best !== b.best ? `Best finish decides, ${nth(a.best)} over ${nth(b.best)}.`
  : a.last !== b.last ? `The last match decides, ${a.last} points to ${b.last}.` : 'Level on every rule.');

const WORDS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
/** What a finished save did to the standings. `tie`: which rule separates the team from another on the same points, empty when nothing has to. */
export function saved(before: readonly Standing[], after: readonly Standing[], team: string): { line: string; tie: string } {
  const at = (rows: readonly Standing[]) => rows.findIndex((r) => r.team === team), from = at(before), to = at(after), me = after[to];
  if (!me) return { line: '', tie: '' };
  const word = (i: number) => WORDS[i] ?? nth(i + 1), rival = [after[to - 1], after[to + 1]].find((r) => r?.points === me.points);
  return {
    line: `Match 2 saved. ${team} ${from === to ? `stays ${word(to)}` : `moves from ${word(from)} to ${word(to)}`} overall with ${String(me.points)} ${me.points === 1 ? 'point' : 'points'}.`,
    tie: rival ? `Level with ${rival.team}. ${after.indexOf(rival) < to ? tieBreak(rival, me) : tieBreak(me, rival)}` : '',
  };
}

/** What one team's new total means for its place in the table. */
export function verdict(before: readonly Standing[], after: readonly Standing[], team: string): string {
  const from = before.findIndex((r) => r.team === team), to = after.findIndex((r) => r.team === team), me = after[to];
  if (!me) return '';
  const move = from === to ? `${team} stays ${nth(to + 1)} overall` : `${team} goes from ${nth(from + 1)} to ${nth(to + 1)} overall`;
  const rival = [after[to - 1], after[to + 1]].find((r) => r?.points === me.points);
  if (!rival) return `${move}.`;
  return `${move}, level with ${rival.team} on ${me.points}. ${after.indexOf(rival) < to ? tieBreak(rival, me) : tieBreak(me, rival)}`;
}
