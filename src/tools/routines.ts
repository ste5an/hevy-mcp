import { defineTool } from './define';
import { compact } from './format';
import { describeSet, collapseSets, type WeightUnit } from './summaries';

type Raw = Record<string, any>;

function describePlannedSet(set: Raw, unit: WeightUnit): string {
  const range = set.rep_range;
  if (range && (range.start || range.end) && set.reps == null) {
    const reps = range.start === range.end ? `${range.start}` : `${range.start ?? '?'}-${range.end ?? '?'}`;
    return describeSet({ ...set, reps }, unit);
  }
  return describeSet(set, unit);
}

export function summarizeRoutine(routine: Raw, unit: WeightUnit, folders: Map<number, string>) {
  return compact({
    id: routine.id,
    title: routine.title,
    folder: folders.get(routine.folder_id),
    notes: routine.notes,
    exercises: ((routine.exercises ?? []) as Raw[]).map((exercise) =>
      compact({
        name: exercise.title,
        notes: exercise.notes,
        restSeconds: exercise.rest_seconds || undefined,
        sets: collapseSets(((exercise.sets ?? []) as Raw[]).map((set) => describePlannedSet(set, unit))),
      }),
    ),
  });
}

export const routines = defineTool({
  name: 'routines',
  title: 'Workout routines',
  description:
    'The saved Hevy routines (the planned gym program): folder, notes and for each exercise the planned sets, reps or rep ranges, weight and rest. Use it to see what the athlete is supposed to lift next.',
  input: {},
  run: async (_args, { client }) => {
    const [list, folders] = await Promise.all([client.getRoutines(), client.getRoutineFolders().catch(() => [])]);
    const names = new Map<number, string>(folders.map((folder) => [folder.id as number, folder.title as string]));
    return { weightUnit: client.weightUnit, routines: list.map((routine) => summarizeRoutine(routine, client.weightUnit, names)) };
  },
});
