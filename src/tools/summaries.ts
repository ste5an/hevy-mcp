import { localDate, localTime } from './dates';
import { clock, compact, km, round } from './format';

type Raw = Record<string, any>;
export type WeightUnit = 'kg' | 'lb';

const KG_TO_LB = 2.20462262185;
const MAX_E1RM_REPS = 12;
const SET_PREFIX: Record<string, string> = { warmup: 'W', dropset: 'D', failure: 'F' };

export function weight(kg: number | null | undefined, unit: WeightUnit): number | undefined {
  if (kg === null || kg === undefined || Number.isNaN(kg)) return undefined;
  return round(unit === 'lb' ? kg * KG_TO_LB : kg, 1);
}

export function estimateOneRepMax(kg: number | null | undefined, reps: number | null | undefined): number | undefined {
  if (!kg || !reps || reps < 1 || reps > MAX_E1RM_REPS) return undefined;
  return reps === 1 ? kg : kg * (1 + reps / 30);
}

export function isWorkingSet(set: Raw): boolean {
  return set.type !== 'warmup';
}

export function describeSet(set: Raw, unit: WeightUnit): string {
  const load = weight(set.weight_kg, unit);
  const reps = set.reps ?? undefined;
  const parts: string[] = [];
  if (load && reps !== undefined) parts.push(`${load}${unit}x${reps}`);
  else if (reps !== undefined) parts.push(`${reps} reps`);
  else if (load) parts.push(`${load}${unit}`);
  if (set.duration_seconds) parts.push(clock(set.duration_seconds)!);
  if (set.distance_meters) parts.push(`${km(set.distance_meters)}km`);
  if (set.rpe) parts.push(`@${set.rpe}`);
  const prefix = SET_PREFIX[set.type];
  return [prefix, ...parts].filter(Boolean).join(' ');
}

export function collapseSets(sets: string[]): string[] {
  const groups: { text: string; count: number }[] = [];
  for (const text of sets) {
    const last = groups[groups.length - 1];
    if (last && last.text === text) last.count += 1;
    else groups.push({ text, count: 1 });
  }
  return groups.map(({ text, count }) => (count > 1 ? `${text} (${count} sets)` : text));
}

function topSetOf(sets: Raw[]): Raw | undefined {
  return sets.reduce<Raw | undefined>((best, set) => {
    if (!best) return set;
    const heavier = (set.weight_kg ?? 0) > (best.weight_kg ?? 0);
    const sameWeightMoreReps = (set.weight_kg ?? 0) === (best.weight_kg ?? 0) && (set.reps ?? 0) > (best.reps ?? 0);
    return heavier || sameWeightMoreReps ? set : best;
  }, undefined);
}

function bestOneRepMax(sets: Raw[]): number | undefined {
  const values = sets.map((set) => estimateOneRepMax(set.weight_kg, set.reps)).filter((v): v is number => v !== undefined);
  return values.length ? Math.max(...values) : undefined;
}

function volumeKg(sets: Raw[]): number {
  return sets.reduce((sum, set) => sum + (set.weight_kg ?? 0) * (set.reps ?? 0), 0);
}

export function summarizeExercise(exercise: Raw, unit: WeightUnit, template?: Raw) {
  const sets: Raw[] = exercise.sets ?? [];
  const working = sets.filter(isWorkingSet);
  const top = topSetOf(working);
  const volume = volumeKg(working);
  return compact({
    name: exercise.title,
    muscle: template?.primary_muscle_group,
    notes: exercise.notes,
    supersetGroup: exercise.supersets_id ?? undefined,
    sets: collapseSets(sets.map((set) => describeSet(set, unit))),
    workingSets: working.length,
    topSet: top ? describeSet(top, unit) : undefined,
    volume: volume > 0 ? round(weight(volume, unit)) : undefined,
    bestE1rm: weight(bestOneRepMax(working), unit),
  });
}

export function workoutDuration(workout: Raw): number | undefined {
  const start = Date.parse(workout.start_time);
  const end = Date.parse(workout.end_time);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return undefined;
  return Math.round((end - start) / 60_000);
}

export function summarizeWorkout(workout: Raw, unit: WeightUnit, options: { brief?: boolean } = {}) {
  const exercises = ((workout.exercises ?? []) as Raw[]).map((exercise) => summarizeExercise(exercise, unit));
  const workingSets = exercises.reduce((sum, exercise) => sum + (exercise.workingSets ?? 0), 0);
  const volume = exercises.reduce((sum, exercise) => sum + (exercise.volume ?? 0), 0);
  return compact({
    id: workout.id,
    title: workout.title,
    date: localDate(workout.start_time),
    time: localTime(workout.start_time),
    durationMin: workoutDuration(workout),
    description: workout.description,
    workingSets,
    volume: volume > 0 ? round(volume) : undefined,
    exercises: options.brief ? exercises.map((exercise) => `${exercise.name} (${exercise.workingSets} sets)`) : exercises,
  });
}

export function summarizeProgress(rows: Raw[], unit: WeightUnit, limit: number) {
  const groups = new Map<string, Raw[]>();
  for (const row of rows) {
    const key = String(row.workout_id ?? row.workout_start_time);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const sessions = [...groups.values()]
    .map((group) => {
      const sets = group.map((row) => ({
        type: row.set_type,
        weight_kg: row.weight_kg,
        reps: row.reps,
        rpe: row.rpe,
        duration_seconds: row.duration_seconds,
        distance_meters: row.distance_meters,
      }));
      const working = sets.filter(isWorkingSet);
      const top = topSetOf(working);
      const start = group[0]!.workout_start_time;
      return {
        timestamp: Date.parse(start),
        date: localDate(start),
        workout: group[0]!.workout_title as string | undefined,
        sets: collapseSets(sets.map((set) => describeSet(set, unit))),
        topSet: top ? describeSet(top, unit) : undefined,
        e1rmKg: bestOneRepMax(working),
        volumeKg: volumeKg(working),
        heaviestKg: top?.weight_kg as number | undefined,
      };
    })
    .sort((a, b) => a.timestamp - b.timestamp);

  const withE1rm = sessions.filter((session) => session.e1rmKg !== undefined);
  const first = withE1rm[0];
  const latest = withE1rm[withE1rm.length - 1];
  const best = withE1rm.reduce<(typeof withE1rm)[number] | undefined>((a, b) => (!a || b.e1rmKg! > a.e1rmKg! ? b : a), undefined);
  const heaviest = sessions.reduce<(typeof sessions)[number] | undefined>(
    (a, b) => ((b.heaviestKg ?? 0) > (a?.heaviestKg ?? 0) ? b : a),
    undefined,
  );

  return {
    summary: compact({
      sessions: sessions.length,
      firstE1rm: weight(first?.e1rmKg, unit),
      latestE1rm: weight(latest?.e1rmKg, unit),
      e1rmChangePercent: first && latest && first !== latest ? round(((latest.e1rmKg! - first.e1rmKg!) / first.e1rmKg!) * 100, 1) : undefined,
      bestE1rm: best ? { value: weight(best.e1rmKg, unit), date: best.date } : undefined,
      heaviestSet: heaviest?.heaviestKg ? { topSet: heaviest.topSet, date: heaviest.date } : undefined,
    }),
    sessions: sessions.slice(-limit).map((session) =>
      compact({
        date: session.date,
        workout: session.workout,
        sets: session.sets,
        topSet: session.topSet,
        e1rm: weight(session.e1rmKg, unit),
        volume: session.volumeKg > 0 ? round(weight(session.volumeKg, unit)) : undefined,
      }),
    ),
  };
}
