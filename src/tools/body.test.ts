import { describe, expect, it } from 'vitest';
import { summarizeMeasurement } from './body';

describe('summarizeMeasurement', () => {
  it('converts mass fields and keeps tape measurements', () => {
    expect(summarizeMeasurement({ date: '2026-10-20', weight_kg: 80, fat_percent: 15, waist_cm: null }, 'kg')).toEqual({
      date: '2026-10-20',
      weight_kg: 80,
      fat_percent: 15,
    });
    expect(summarizeMeasurement({ date: '2026-10-20T08:00:00Z', weight_kg: 80 }, 'lb')).toEqual({ date: '2026-10-20', weight_lb: 176.4 });
  });
});
