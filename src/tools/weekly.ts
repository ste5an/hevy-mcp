import { z } from 'zod';
import { addDays, localDate, resolveDate } from './dates';
import { defineTool } from './define';
import { clock, compact, round } from './format';
import { isWorkingSet, summarizeWorkout, type WeightUnit } from './summaries';

type Raw = Record<string, any>;

export function weekStart(date: string): string {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, -((weekday + 6) % 7));
}

export function summarizeWeeks(
  workouts: Raw[],
  firstWeek: string,
  weekCount: number,
  unit: WeightUnit,
  muscleByTemplate: Map<string, string> = new Map(),
) {
  const weeks = Array.from({ length: weekCount }, (_, index) => {
    const start = addDays(firstWeek, index * 7);
    const end = addDays(start, 6);
    const inWeek = workouts.filter((workout) => {
      const day = localDate(workout.start_time);
      return day >= start && day <= end;
    });
    const summaries = inWeek.map((workout) => summarizeWorkout(workout, unit, { brief: true }));
    const volume = summaries.reduce((sum, item) => sum + (item.volume ?? 0), 0);
    const seconds = summaries.reduce((sum, item) => sum + (item.durationMin ?? 0) * 60, 0);
    const setsByMuscle: Record<string, number> = {};
    for (const workout of inWeek) {
      for (const exercise of (workout.exercises ?? []) as Raw[]) {
        const muscle = muscleByTemplate.get(exercise.exercise_template_id);
        if (!muscle) continue;
        const working = ((exercise.sets ?? []) as Raw[]).filter(isWorkingSet).length;
        setsByMuscle[muscle] = (setsByMuscle[muscle] ?? 0) + working;
      }
    }
    return compact({
      weekStart: start,
      weekEnd: end,
      sessions: inWeek.length,
      workouts: summaries.map((item) => `${item.date} ${item.title}`),
      workingSets: summaries.reduce((sum, item) => sum + (item.workingSets ?? 0), 0),
      volume: volume > 0 ? round(volume) : undefined,
      totalTime: inWeek.length ? clock(seconds) : undefined,
      setsByMuscle: Object.keys(setsByMuscle).length ? setsByMuscle : undefined,
    });
  });
  return weeks.map((week, index) => {
    const previous = weeks[index - 1];
    const change =
      previous?.volume && week.volume !== undefined ? round(((week.volume - previous.volume) / previous.volume) * 100) : undefined;
    return compact({ ...week, volumeChangePercent: change });
  });
}

export const weeklySummary = defineTool({
  name: 'weekly_summary',
  title: 'Weekly gym summary',
  description:
    'Gym totals per week (Monday to Sunday) from Hevy: sessions, workout names, working sets, total volume, time, working sets per primary muscle group and the volume change versus the previous week. Defaults to the last 4 weeks including the current one.',
  input: {
    weeks: z.number().int().min(1).max(12).optional().describe('How many weeks to show, ending with the week of `date`. Default 4.'),
    date: z.string().optional().describe('A date inside the last week to show: YYYY-MM-DD, today or yesterday. Default today.'),
  },
  run: async ({ weeks, date }, { client }) => {
    const count = weeks ?? 4;
    const lastWeek = weekStart(resolveDate(date));
    const firstWeek = addDays(lastWeek, -(count - 1) * 7);
    const found = await client.getWorkoutsBetween(firstWeek, addDays(lastWeek, 6));
    let muscles = new Map<string, string>();
    try {
      const templates = await client.getExerciseTemplates();
      muscles = new Map(templates.filter((t) => t.primary_muscle_group).map((t) => [t.id as string, t.primary_muscle_group as string]));
    } catch {
    }
    return {
      weightUnit: client.weightUnit,
      weeks: summarizeWeeks(found, firstWeek, count, client.weightUnit, muscles),
    };
  },
});

