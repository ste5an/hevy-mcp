import { describe, expect, it } from 'vitest';
import { HevyClient, HevyHttpError } from './client';
import { sampleWorkout } from '../tools/fixtures';
import { workouts } from '../tools/workouts';
import { exerciseProgress } from '../tools/progress';

type Handler = (url: URL) => { status?: number; body?: unknown };

function fakeFetch(handler: Handler, calls: URL[] = []): typeof fetch {
  return (async (input: URL | string) => {
    const url = new URL(String(input));
    calls.push(url);
    const { status = 200, body = {} } = handler(url);
    return new Response(JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
}

const day = (iso: string, id: string) => ({ ...sampleWorkout, id, start_time: `${iso}T12:00:00+00:00`, end_time: `${iso}T13:00:00+00:00` });

describe('HevyClient', () => {
  it('sends the api-key header and query parameters', async () => {
    let seen: Headers | undefined;
    const fetcher = (async (input: URL | string, init?: RequestInit) => {
      seen = new Headers(init?.headers);
      expect(String(input)).toContain('/v1/workouts/count');
      return new Response(JSON.stringify({ workout_count: 7 }));
    }) as unknown as typeof fetch;
    const client = new HevyClient({ apiKey: 'secret', fetcher });
    expect(await client.getWorkoutCount()).toBe(7);
    expect(seen?.get('api-key')).toBe('secret');
  });

  it('pages through workouts and stops once a page is older than the range', async () => {
    const pages: Record<string, unknown[]> = {
      '1': [day('2026-10-26', 'a'), day('2026-10-24', 'b')],
      '2': [day('2026-10-20', 'c'), day('2026-10-18', 'd')],
      '3': [day('2026-10-01', 'e')],
    };
    const calls: URL[] = [];
    const client = new HevyClient({
      apiKey: 'k',
      fetcher: fakeFetch((url) => ({ body: { page: Number(url.searchParams.get('page')), page_count: 3, workouts: pages[url.searchParams.get('page')!] } }), calls),
    });
    const found = await client.getWorkoutsBetween('2026-10-19', '2026-10-27');
    expect(found.map((w) => w.id)).toEqual(['a', 'b', 'c']);
    expect(calls).toHaveLength(2);
    expect(calls[0]!.searchParams.get('pageSize')).toBe('10');
  });

  it('retries on 429 and then surfaces the status', async () => {
    let attempts = 0;
    const client = new HevyClient({
      apiKey: 'k',
      fetcher: fakeFetch(() => {
        attempts += 1;
        return { status: attempts < 2 ? 429 : 200, body: { workout_count: 1 } };
      }),
    });
    expect(await client.getWorkoutCount()).toBe(1);
    expect(attempts).toBe(2);

    const failing = new HevyClient({ apiKey: 'k', fetcher: fakeFetch(() => ({ status: 401 })) });
    await expect(failing.getWorkoutCount()).rejects.toBeInstanceOf(HevyHttpError);
  });

  it('reads weights in pounds when asked', () => {
    expect(new HevyClient({ apiKey: 'k', env: { HEVY_WEIGHT_UNIT: 'lb' } }).weightUnit).toBe('lb');
    expect(new HevyClient({ apiKey: 'k', env: {} }).weightUnit).toBe('kg');
  });
});

describe('tools on top of the client', () => {
  it('workouts returns summarized sessions in range', async () => {
    const client = new HevyClient({
      apiKey: 'k',
      fetcher: fakeFetch(() => ({ body: { page: 1, page_count: 1, workouts: [day('2026-10-26', 'a')] } })),
    });
    const result = (await workouts.run({ from: '2026-10-20', to: '2026-10-27' } as any, { client })) as any;
    expect(result.count).toBe(1);
    expect(result.workouts[0]).toMatchObject({ id: 'a', title: 'Lower A', durationMin: 60, workingSets: 5 });
  });

  it('exercise_progress resolves a name to a template and summarizes its history', async () => {
    const client = new HevyClient({
      apiKey: 'k',
      fetcher: fakeFetch((url) => {
        if (url.pathname === '/v1/exercise_templates') {
          return { body: { page: 1, page_count: 1, exercise_templates: [{ id: 't-squat', title: 'Squat (Barbell)', primary_muscle_group: 'quadriceps' }] } };
        }
        expect(url.pathname).toBe('/v1/exercise_history/t-squat');
        return {
          body: {
            exercise_history: [
              { workout_id: 'a', workout_title: 'Lower A', workout_start_time: '2026-10-01T12:00:00+00:00', weight_kg: 100, reps: 5, set_type: 'normal' },
              { workout_id: 'b', workout_title: 'Lower A', workout_start_time: '2026-10-15T12:00:00+00:00', weight_kg: 105, reps: 5, set_type: 'normal' },
            ],
          },
        };
      }),
    });
    const result = (await exerciseProgress.run({ exercise: 'squat', to: '2026-10-28', days: 60 } as any, { client })) as any;
    expect(result.exercise.id).toBe('t-squat');
    expect(result.summary.sessions).toBe(2);
    expect(result.summary.e1rmChangePercent).toBe(5);
  });
});
