import { describe, expect, it } from 'vitest';
import { sampleWorkout } from './fixtures';
import { summarizeWeeks, weekStart } from './weekly';

describe('weekStart', () => {
  it('returns the Monday of the week', () => {
    expect(weekStart('2026-10-28')).toBe('2026-10-26');
    expect(weekStart('2026-10-26')).toBe('2026-10-26');
    expect(weekStart('2026-11-01')).toBe('2026-10-26');
  });
});

describe('summarizeWeeks', () => {
  it('totals each week, counts sets per muscle and compares volume', () => {
    const earlier = { ...sampleWorkout, id: 'w0', start_time: '2026-10-19T12:00:00+00:00', end_time: '2026-10-19T13:00:00+00:00' };
    const muscles = new Map([['t-squat', 'quadriceps']]);
    const weeks = summarizeWeeks([sampleWorkout, earlier], '2026-10-19', 2, 'kg', muscles);
    expect(weeks).toHaveLength(2);
    expect(weeks[1]).toMatchObject({ weekStart: '2026-10-26', sessions: 1, workingSets: 5, volume: 2310, setsByMuscle: { quadriceps: 4 } });
    expect(weeks[1]!.volumeChangePercent).toBe(0);
    expect(weeks[0]!.volumeChangePercent).toBeUndefined();
  });

  it('reports empty weeks without sessions', () => {
    const weeks = summarizeWeeks([], '2026-10-19', 1, 'kg');
    expect(weeks[0]).toEqual({ weekStart: '2026-10-19', weekEnd: '2026-10-25', sessions: 0, workouts: [], workingSets: 0 });
  });
});
