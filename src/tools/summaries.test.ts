import { describe, expect, it } from 'vitest';
import { sampleWorkout } from './fixtures';
import { collapseSets, describeSet, estimateOneRepMax, summarizeProgress, summarizeWorkout, weight } from './summaries';

describe('weight', () => {
  it('keeps kilograms and converts to pounds', () => {
    expect(weight(82.5, 'kg')).toBe(82.5);
    expect(weight(100, 'lb')).toBe(220.5);
    expect(weight(null, 'kg')).toBeUndefined();
  });
});

describe('estimateOneRepMax', () => {
  it('uses the Epley formula up to 12 reps', () => {
    expect(estimateOneRepMax(100, 1)).toBe(100);
    expect(estimateOneRepMax(100, 5)).toBeCloseTo(116.67, 1);
    expect(estimateOneRepMax(100, 20)).toBeUndefined();
    expect(estimateOneRepMax(0, 5)).toBeUndefined();
  });
});

describe('describeSet', () => {
  it('formats weighted, bodyweight, timed and tagged sets', () => {
    expect(describeSet({ type: 'normal', weight_kg: 100, reps: 5, rpe: 8 }, 'kg')).toBe('100kgx5 @8');
    expect(describeSet({ type: 'warmup', weight_kg: 60, reps: 8 }, 'kg')).toBe('W 60kgx8');
    expect(describeSet({ type: 'normal', weight_kg: null, reps: 12 }, 'kg')).toBe('12 reps');
    expect(describeSet({ type: 'normal', duration_seconds: 90 }, 'kg')).toBe('1:30');
    expect(describeSet({ type: 'dropset', weight_kg: 50, reps: 10 }, 'lb')).toBe('D 110.2lbx10');
  });
});

describe('collapseSets', () => {
  it('groups consecutive identical sets', () => {
    expect(collapseSets(['a', 'a', 'a', 'b', 'a'])).toEqual(['a (3 sets)', 'b', 'a']);
  });
});

describe('summarizeWorkout', () => {
  it('summarizes sets, volume and duration without counting warm-ups', () => {
    const result = summarizeWorkout(sampleWorkout, 'kg');
    expect(result.durationMin).toBe(58);
    expect(result.workingSets).toBe(5);
    expect(result.volume).toBe(2310);
    const squat = (result.exercises as any[])[0];
    expect(squat.sets).toEqual(['W 60kgx8', '100kgx5 @8 (3 sets)', 'F 90kgx9']);
    expect(squat.topSet).toBe('100kgx5 @8');
    expect(squat.bestE1rm).toBe(117);
    expect(squat.notes).toBe('belt on top sets');
  });

  it('returns names only in brief mode', () => {
    expect(summarizeWorkout(sampleWorkout, 'kg', { brief: true }).exercises).toEqual(['Squat (Barbell) (4 sets)', 'Plank (1 sets)']);
  });
});

describe('summarizeProgress', () => {
  const row = (workout_id: string, day: string, weight_kg: number, reps: number) => ({
    workout_id,
    workout_title: 'Push',
    workout_start_time: `${day}T12:00:00+00:00`,
    weight_kg,
    reps,
    set_type: 'normal',
  });

  it('groups sets into sessions and reports the change in estimated 1RM', () => {
    const rows = [row('a', '2026-09-01', 80, 5), row('a', '2026-09-01', 80, 5), row('b', '2026-10-01', 90, 5)];
    const result = summarizeProgress(rows, 'kg', 12);
    expect(result.sessions).toHaveLength(2);
    expect(result.sessions[0]).toMatchObject({ date: '2026-09-01', sets: ['80kgx5 (2 sets)'] });
    expect(result.summary.sessions).toBe(2);
    expect(result.summary.e1rmChangePercent).toBe(12.5);
    expect(result.summary.bestE1rm).toMatchObject({ date: '2026-10-01' });
  });

  it('limits the sessions listed to the most recent ones', () => {
    const rows = [row('a', '2026-09-01', 80, 5), row('b', '2026-09-08', 80, 5), row('c', '2026-09-15', 80, 5)];
    const result = summarizeProgress(rows, 'kg', 2);
    expect(result.sessions.map((s) => s.date)).toEqual(['2026-09-08', '2026-09-15']);
    expect(result.summary.sessions).toBe(3);
  });

  it('handles an empty history', () => {
    expect(summarizeProgress([], 'kg', 12).sessions).toEqual([]);
  });
});
