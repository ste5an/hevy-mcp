import { describe, expect, it } from 'vitest';
import { summarizeRoutine } from './routines';

describe('summarizeRoutine', () => {
  it('shows rep ranges, rest and the folder name', () => {
    const routine = {
      id: 'r1',
      title: 'Upper A',
      folder_id: 7,
      exercises: [
        {
          title: 'Row',
          rest_seconds: 90,
          sets: [
            { type: 'normal', weight_kg: 60, reps: null, rep_range: { start: 8, end: 12 } },
            { type: 'normal', weight_kg: 60, reps: null, rep_range: { start: 8, end: 12 } },
          ],
        },
      ],
    };
    expect(summarizeRoutine(routine, 'kg', new Map([[7, 'PPL']]))).toEqual({
      id: 'r1',
      title: 'Upper A',
      folder: 'PPL',
      exercises: [{ name: 'Row', restSeconds: 90, sets: ['60kgx8-12 (2 sets)'] }],
    });
  });
});
