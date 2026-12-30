// What the dial adds round Winter Arc's schedule: where the handles may go. The schedule itself is the app's own, in winter-arc.ts.
import type { Anchors } from './winter-arc';

export const HANDLES = ['wakeTime', 'leaveHomeTime', 'returnHomeTime', 'bedTime'] as const;
export type Handle = (typeof HANDLES)[number];
/** Minutes since midnight. Sleep may lie past 1440: a bedtime after midnight belongs to the same day. */
export type Day = Record<Handle, number>;

export const read = (time: string): number => { const [h = 0, m = 0] = time.split(':').map(Number); return h * 60 + m; };
export const write = (min: number): string => { const x = ((Math.round(min) % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
export const anchors = (day: Day): Anchors => ({ wakeTime: write(day.wakeTime), leaveHomeTime: write(day.leaveHomeTime), returnHomeTime: write(day.returnHomeTime), bedTime: write(day.bedTime) });
/** Four typed times as one day that starts when you wake. */
export const dayFrom = (a: Anchors): Day => {
  const wakeTime = read(a.wakeTime), after = (time: string, from: number) => { let m = read(time); while (m < from) m += 1440; return m; };
  const leaveHomeTime = after(a.leaveHomeTime, wakeTime), returnHomeTime = after(a.returnHomeTime, leaveHomeTime);
  return { wakeTime, leaveHomeTime, returnHomeTime, bedTime: after(a.bedTime, returnHomeTime) };
};

/** The gaps the app's schedule needs between two handles to stay in order: a workout and a bath, a working day, an evening. */
const GAP = { morning: 95, away: 525, evening: 95, night: 240 };
/** How far a handle can go before it meets its neighbours. */
export function limits(day: Day, handle: Handle): readonly [min: number, max: number] {
  switch (handle) {
    case 'wakeTime': return [day.bedTime - 1440 + GAP.night, day.leaveHomeTime - GAP.morning];
    case 'leaveHomeTime': return [day.wakeTime + GAP.morning, day.returnHomeTime - GAP.away];
    case 'returnHomeTime': return [day.leaveHomeTime + GAP.away, day.bedTime - GAP.evening];
    case 'bedTime': return [day.returnHomeTime + GAP.evening, day.wakeTime + 1440 - GAP.night];
  }
}
export const move = (day: Day, handle: Handle, to: number): Day => { const [min, max] = limits(day, handle); return { ...day, [handle]: Math.min(max, Math.max(min, to)) }; };

/** Moves a handle to a typed time of day. Null when the day has no place for it there. */
export const typedTo = (day: Day, handle: Handle, time: number): Day | null => { const [min, max] = limits(day, handle), to = [time - 1440, time, time + 1440].find((t) => t >= min && t <= max); return to === undefined ? null : { ...day, [handle]: to }; };

/** Degrees clockwise from the top. Noon is at the top and midnight at the bottom, so the day goes over like the sun. */
export const angle = (min: number): number => min / 4 + 180;
/** The minute nearest to `near` that lies at this angle. Dragging past midnight carries on instead of jumping back a day. */
export const minuteAt = (degrees: number, near: number): number => { const m = (degrees - 180) * 4; return m + Math.round((near - m) / 1440) * 1440; };

/** A time of day as the minute it has in the day that starts at `from`, also when that day begins before midnight. */
export const inDay = (min: number, from: number): number => from + (((min - from) % 1440) + 1440) % 1440;

/** Names need room on the dial. Moves them apart until neighbours are `gap` degrees from each other, keeping their order. */
export function spread(angles: readonly number[], gap: number): number[] {
  const out = [...angles];
  for (let round = 0; round < 60; round++) {
    let moved = false;
    for (let i = 1; i < out.length; i++) {
      const a = out[i - 1] ?? 0, b = out[i] ?? 0, short = gap - (b - a);
      if (short > .01) { out[i - 1] = a - short / 2; out[i] = b + short / 2; moved = true; }
    }
    if (!moved) break;
  }
  return out;
}
