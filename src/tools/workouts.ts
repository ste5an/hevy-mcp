import { z } from 'zod';
import { dateField, localDate, rangeFields, resolveDate, resolveRange } from './dates';
import { defineTool } from './define';
import { summarizeWorkout } from './summaries';

export const workouts = defineTool({
  name: 'workouts',
  title: 'Gym workouts',
  description:
    'Hevy strength workouts in a date range, newest first: title, date, duration, working sets, total volume and for each exercise every set (weight x reps, warm-up W, drop set D, failure F, RPE), top set, estimated 1RM and notes. Defaults to the last 14 days. Set `brief` for just titles, volume and exercise names.',
  input: {
    ...rangeFields,
    brief: z.boolean().optional().describe('Return only titles, volume and exercise names per workout.'),
  },
  run: async ({ from, to, days, brief }, { client }) => {
    const range = resolveRange({ from, to, days }, 14);
    const found = await client.getWorkoutsBetween(range.from, range.to);
    return {
      from: range.from,
      to: range.to,
      weightUnit: client.weightUnit,
      count: found.length,
      workouts: found.map((workout) => summarizeWorkout(workout, client.weightUnit, { brief })),
    };
  },
});

export const workout = defineTool({
  name: 'workout',
  title: 'One gym workout',
  description:
    'One Hevy workout in full detail, by id or by date. With neither, returns the most recent workout. If several workouts happened on the date, all are returned.',
  input: {
    id: z.string().optional().describe('Hevy workout id (from the `workouts` tool).'),
    date: dateField.describe('Date as YYYY-MM-DD, "today" or "yesterday". Ignored when `id` is given.'),
  },
  run: async ({ id, date }, { client }) => {
    const unit = client.weightUnit;
    if (id) return { weightUnit: unit, workouts: [summarizeWorkout(await client.getWorkout(id), unit)] };
    if (date) {
      const day = resolveDate(date);
      const found = await client.getWorkoutsBetween(day, day);
      return { weightUnit: unit, date: day, workouts: found.map((item) => summarizeWorkout(item, unit)) };
    }
    const latest = await client.getLatestWorkout();
    if (!latest) return { weightUnit: unit, workouts: [] };
    return { weightUnit: unit, date: localDate(latest.start_time), workouts: [summarizeWorkout(latest, unit)] };
  },
});
