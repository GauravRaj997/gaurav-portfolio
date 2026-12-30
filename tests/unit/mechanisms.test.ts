import { describe, expect, it } from 'vitest';
import { leaderboard, LIMITS, refusal, SAMPLE, saved, type MatchResult, type TeamResults } from '../../src/mechanisms/igri';
import { gate } from '../../src/mechanisms/medread';
import { generateSchedule, toTime } from '../../src/mechanisms/winter-arc';

const table = (rows: ReturnType<typeof leaderboard>) => rows.map((r) => [r.team, r.points]);
/** The sample season with some of its second match replaced. */
const season = (second: Record<string, MatchResult> = {}) =>
  SAMPLE.map(({ team, matches }) => ({ team, matches: [matches[0], second[team] ?? matches[1]] as const }));

describe('IGRI scoring', () => {
  it('gives the points in assets/shots/igri/match-results.webp', () => {
    expect(table(leaderboard(SAMPLE.map(({ team, matches }) => ({ team, matches: [matches[0]] as const }))))).toEqual([
      ['Bravo', 22], ['Alpha', 21], ['Charlie', 15], ['Delta', 11],
    ]);
  });
  it('gives the totals in leaderboard.webp, Delta above Charlie on the last match', () => {
    const rows = leaderboard(season());
    expect(table(rows)).toEqual([['Bravo', 47], ['Alpha', 39], ['Delta', 25], ['Charlie', 25]]);
    expect(rows[2]).toMatchObject({ kills: 7, best: 3, last: 14 });
    expect(rows[3]).toMatchObject({ kills: 7, best: 3, last: 10 });
  });
  it('ranks again when Charlie wins with 12 kills and Bravo drops to fourth', () => {
    const second = { Charlie: { placement: 1, kills: 12 }, Bravo: { placement: 4, kills: 10 } };
    expect(table(leaderboard(season(second)))).toEqual([['Charlie', 42], ['Bravo', 40], ['Alpha', 39], ['Delta', 25]]);
  });
  it('breaks ties by kills, then by best finish', () => {
    const one = (team: string, ...matches: [MatchResult, ...MatchResult[]]) => ({ team, matches });
    expect(table(leaderboard([one('A', { placement: 1, kills: 0 }), one('B', { placement: 2, kills: 3 })]))).toEqual([['B', 15], ['A', 15]]);
    const [first, next] = leaderboard([
      one('Steady', { placement: 5, kills: 2 }, { placement: 5, kills: 2 }), // 6 + 6 + 4
      one('Spiky', { placement: 3, kills: 2 }, { placement: 9, kills: 2 }), // 10 + 2 + 4
    ]);
    expect([first?.team, next?.team, first?.points, next?.points]).toEqual(['Spiky', 'Steady', 16, 16]);
  });
  it('refuses two teams on one place, and nothing else that is in range', () => {
    expect(refusal([{ placement: 3, kills: 2 }, { placement: 3, kills: 4 }])).toBe('Two teams have the same placement; nothing saved.');
    expect(refusal([{ placement: 1, kills: 0 }, { placement: 10, kills: 30 }])).toBeNull();
  });
  it('allows places 1 to 10 and kills 0 to 30', () => {
    expect(LIMITS).toEqual({ placement: [1, 10], kills: [0, 30] });
    for (const bad of [{ placement: 0, kills: 0 }, { placement: 11, kills: 0 }, { placement: 1, kills: -1 }, { placement: 1, kills: 31 }, { placement: 1.5, kills: 0 }]) {
      expect(refusal([bad])).toMatch(/^Places go from 1 to 10/);
    }
  });
});

describe('Winter Arc schedule', () => {
  const day = { wakeTime: '05:15', leaveHomeTime: '08:30', returnHomeTime: '20:30', bedTime: '22:30' };
  it('reproduces the default day in the app\'s own test', () => {
    expect(generateSchedule(day).map((i) => `${i.time} ${i.id}`)).toEqual([
      '05:15 wake', '05:35 workout', '06:20 cooldown', '07:00 breakfast', '08:30 leave', '10:30 snack-am', '13:30 lunch',
      '17:00 snack-pm', '20:30 home', '20:45 dinner', '21:15 walk', '21:45 prep', '22:15 phone-down', '22:30 sleep',
    ]);
  });
  it('moves the day with the office hours', () => {
    const t = Object.fromEntries(generateSchedule({ ...day, leaveHomeTime: '09:30', returnHomeTime: '19:00' }).map((i) => [i.id, i.time]));
    expect(t).toMatchObject({ lunch: '14:30', dinner: '19:15', walk: '19:45' });
  });
  it('keeps a bedtime after midnight last', () => {
    expect(generateSchedule({ ...day, bedTime: '00:15' }).at(-1)).toMatchObject({ id: 'sleep', time: '00:15' });
    expect(toTime(-15)).toBe('23:45');
  });
});

describe('MedRead review gate', () => {
  const text = 'Sample Clinic Dr. A Example Rx Tab Paracetamol';
  it('stops below 0.75 and passes at 0.75', () => {
    expect(gate(text, 0.74)).toEqual({ stop: 2, reason: 'LOW_CONFIDENCE' });
    expect(gate(text, 0.75)).toEqual({ stop: null });
  });
  it('stops a blank page, noise and other documents, whatever the confidence', () => {
    expect(gate('  Rx  ', 1)).toEqual({ stop: 0, reason: 'BLANK_PAGE' });
    expect(gate('## 1 %% x9 -- 77 Rx || clinic ~~ 0', 1)).toEqual({ stop: 0, reason: 'GIBBERISH_TEXT' });
    expect(gate('A shopping list with bread, milk and eggs', 1)).toEqual({ stop: 1, reason: 'NOT_A_PRESCRIPTION' });
  });
});

describe('what the board says after a save', () => {
  const before = leaderboard(SAMPLE);
  /** The sample season with one team's second match changed. */
  const season = (team: string, second: MatchResult): TeamResults[] => SAMPLE.map((t) => (t.team === team ? { team, matches: [t.matches[0], second] } : t));
  const says = (team: string, second: MatchResult) => saved(before, leaderboard(season(team, second)), team);

  it('names the match, the move and the total, from the numbers', () => {
    expect(says('Charlie', { placement: 4, kills: 3 })).toEqual({ line: 'Match 2 saved. Charlie moves from fourth to third overall with 26 points.', tie: '' });
    expect(says('Bravo', { placement: 9, kills: 0 }).line).toBe('Match 2 saved. Bravo moves from first to fourth overall with 24 points.');
  });
  it('does not claim a move when there is none, and says who it is level with', () => {
    const same = says('Charlie', { placement: 4, kills: 2 });
    expect(same.line).toBe('Match 2 saved. Charlie stays fourth overall with 25 points.'); expect(same.tie).toContain('Level with Delta.');
  });
});
