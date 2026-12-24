// Ported from github.com/GauravRaj997/winter-arc, src/domain/schedule.ts and time.ts at eb61215, through
// concepts/shared/mechanisms.js: a training day at the office.

export type Anchors = { wakeTime: string; leaveHomeTime: string; returnHomeTime: string; bedTime: string };
export type ScheduleItem = { id: string; time: string; min: number; label: string };

const toMin = (t: string) => {
  const [h = NaN, m = NaN] = t.split(':').map(Number);
  return h * 60 + m;
};

export const toTime = (m: number) => {
  const x = ((m % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};

/** Derives the whole day from four times. */
export function generateSchedule({ wakeTime, leaveHomeTime, returnHomeTime, bedTime }: Anchors): ScheduleItem[] {
  const W = toMin(wakeTime);
  const L = toMin(leaveHomeTime);
  const R = toMin(returnHomeTime);
  const B = toMin(bedTime);
  const at = (id: string, min: number, label: string): ScheduleItem => ({ id, time: toTime(min), min, label });
  const items = [
    at('wake', W, 'Wake up'),
    at('workout', W + 20, 'Morning workout'),
    at('cooldown', W + 65, 'Cool down, bath'),
    at('breakfast', Math.min(W + 105, L - 30), 'Breakfast'),
    at('leave', L, 'Leave home'),
    at('snack-am', L + 120, 'Morning snack'),
    at('lunch', L + 300, 'Lunch'),
    at('snack-pm', R - 210, 'Evening snack'),
    at('home', R, 'Home'),
    at('dinner', R + 15, 'Dinner'),
    at('walk', R + 45, 'Evening walk'),
    at('prep', R + 75, 'Prepare for tomorrow'),
    at('phone-down', B - 15, 'Phone down'),
    at('sleep', B, 'Sleep'),
  ];
  // Order by time since waking, so a bedtime after midnight still sorts last.
  const since = (i: ScheduleItem) => (i.min - W + 1440) % 1440;
  return items.sort((a, b) => since(a) - since(b));
}
