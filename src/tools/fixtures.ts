export const squat = { type: 'normal', weight_kg: 100, reps: 5, rpe: 8 };

export const sampleWorkout = {
  id: 'w1',
  title: 'Lower A',
  start_time: '2026-10-26T12:00:00+00:00',
  end_time: '2026-10-26T12:58:00+00:00',
  exercises: [
    {
      title: 'Squat (Barbell)',
      exercise_template_id: 't-squat',
      notes: 'belt on top sets',
      sets: [
        { type: 'warmup', weight_kg: 60, reps: 8 },
        squat,
        squat,
        { type: 'normal', weight_kg: 100, reps: 5, rpe: 8 },
        { type: 'failure', weight_kg: 90, reps: 9 },
      ],
    },
    {
      title: 'Plank',
      exercise_template_id: 't-plank',
      sets: [{ type: 'normal', duration_seconds: 60 }],
    },
  ],
};
