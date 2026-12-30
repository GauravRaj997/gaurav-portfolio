import { describe, expect, it } from 'vitest';
import { anchors, angle, type Day, dayFrom, HANDLES, inDay, limits, minuteAt, move, spread, typedTo, write } from '../../src/mechanisms/day';
import { generateSchedule } from '../../src/mechanisms/winter-arc';

const DAY: Day = dayFrom({ wakeTime: '05:15', leaveHomeTime: '08:30', returnHomeTime: '20:30', bedTime: '22:30' });
const ORDER = ['wake', 'workout', 'cooldown', 'breakfast', 'leave', 'snack-am', 'lunch', 'snack-pm', 'home', 'dinner', 'walk', 'prep', 'phone-down', 'sleep'];

describe('the dial', () => {
  it('keeps the app\'s day in order wherever a handle stops', () => {
    for (const handle of HANDLES) for (const end of limits(DAY, handle)) {
      const day = move(DAY, handle, end);
      expect(generateSchedule(anchors(day)).map((i) => i.id), `${handle} at ${write(end)}`).toEqual(ORDER);
    }
  });
  it('stops a handle at its neighbour', () => { expect(write(move(DAY, 'leaveHomeTime', 0).leaveHomeTime)).toBe('06:50'); });
  it('takes a typed time only where the day has a place for it, never the nearest other one', () => {
    expect(typedTo(DAY, 'leaveHomeTime', 600)?.leaveHomeTime).toBe(600);
    expect(typedTo(DAY, 'bedTime', 15)?.bedTime).toBe(1455); // 00:15 is the end of this day, not its beginning
    expect(typedTo(DAY, 'wakeTime', 19 * 60)).toBeNull();
  });
  it('orders a day that starts before midnight from its own beginning', () => { expect([-55, 510, 1300].map((m) => inDay(m, -55))).toEqual([-55, 510, 1300]); expect(inDay(510 - 1440, -55)).toBe(510); });
  it('lets sleep go past midnight', () => { const late = move(DAY, 'bedTime', 1440 + 15); expect(anchors(late).bedTime).toBe('00:15'); expect(dayFrom(anchors(late))).toEqual(late); });
  it('turns angles into the nearest minute, across midnight too', () => { expect(minuteAt(angle(330), 300)).toBe(330); expect(minuteAt(angle(10), 1430)).toBe(1450); });
  it('moves names apart and keeps their order', () => { const out = spread([10, 11, 12, 40], 5); expect(out.every((a, i) => i === 0 || a - (out[i - 1] ?? 0) >= 4.9)).toBe(true); expect(out[3]).toBe(40); });
});
