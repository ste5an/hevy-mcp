import { describe, expect, it } from 'vitest';
import { rankTemplates } from './templates';

const templates = [
  { id: '1', title: 'Bench Press (Barbell)', primary_muscle_group: 'chest' },
  { id: '2', title: 'Incline Bench Press (Dumbbell)', primary_muscle_group: 'chest' },
  { id: '3', title: 'Bench Press', primary_muscle_group: 'chest' },
  { id: '4', title: 'Squat (Barbell)', primary_muscle_group: 'quadriceps' },
];

describe('rankTemplates', () => {
  it('prefers exact and prefix matches', () => {
    expect(rankTemplates(templates, 'bench press').map((t) => t.id)).toEqual(['3', '1', '2']);
  });

  it('matches partial words in any order', () => {
    expect(rankTemplates(templates, 'barbell squ').map((t) => t.id)).toEqual(['4']);
  });

  it('filters by muscle group and lists all with an empty query', () => {
    expect(rankTemplates(templates, '', 'quad').map((t) => t.id)).toEqual(['4']);
    expect(rankTemplates(templates, '')).toHaveLength(4);
  });
});
