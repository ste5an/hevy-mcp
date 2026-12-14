import { baseUrl, readApiKey } from './auth';
import { localDate } from '../tools/dates';
import type { WeightUnit } from '../tools/summaries';

type Raw = Record<string, any>;
export type QueryParams = Record<string, string | number | boolean | undefined>;

const REQUEST_TIMEOUT_MS = 30_000;
const MAX_REQUEST_ATTEMPTS = 3;
const RETRY_DELAY_MS = 500;
const WORKOUT_PAGE_SIZE = 10;
const LIST_PAGE_SIZE = 10;
const TEMPLATE_PAGE_SIZE = 100;
const MAX_PAGES = 60;

export class HevyHttpError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
  ) {
    super(`Hevy request failed (${status}) for ${path}`);
    this.name = 'HevyHttpError';
  }
}

export type ClientOptions = {
  apiKey?: string;
  env?: NodeJS.ProcessEnv;
  fetcher?: typeof fetch;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class HevyClient {
  readonly weightUnit: WeightUnit;
  private readonly env: NodeJS.ProcessEnv;
  private readonly apiKey?: string;
  private readonly fetcher: typeof fetch;
  private templates: Raw[] | null = null;

  constructor(options: ClientOptions = {}) {
    this.env = options.env ?? process.env;
    this.apiKey = options.apiKey;
    this.fetcher = options.fetcher ?? fetch;
    this.weightUnit = this.env.HEVY_WEIGHT_UNIT?.toLowerCase() === 'lb' ? 'lb' : 'kg';
  }

  async connect(): Promise<void> {
    this.key();
  }

  private key(): string {
    return this.apiKey ?? readApiKey(this.env);
  }

  async get<T = any>(path: string, params: QueryParams = {}): Promise<T> {
    const url = new URL(`${baseUrl(this.env)}${path}`);
    for (const [name, value] of Object.entries(params)) {
      if (value !== undefined) url.searchParams.set(name, String(value));
    }
    for (let attempt = 1; ; attempt++) {
      const response = await this.fetcher(url, {
        headers: { 'api-key': this.key(), Accept: 'application/json' },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (response.ok) return (await response.json()) as T;
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt >= MAX_REQUEST_ATTEMPTS) throw new HevyHttpError(response.status, path);
      await sleep(RETRY_DELAY_MS * attempt);
    }
  }

  private async collectPages(
    path: string,
    listKey: string,
    pageSize: number,
    params: QueryParams,
    isDone: (page: Raw[]) => boolean,
  ): Promise<Raw[]> {
    const items: Raw[] = [];
    for (let page = 1; page <= MAX_PAGES; page++) {
      const response = await this.get<Raw>(path, { ...params, page, pageSize });
      const batch: Raw[] = response[listKey] ?? [];
      items.push(...batch);
      if (batch.length === 0 || page >= (response.page_count ?? page) || isDone(batch)) break;
    }
    return items;
  }

  async getWorkoutsBetween(from: string, to: string): Promise<Raw[]> {
    const all = await this.collectPages('/v1/workouts', 'workouts', WORKOUT_PAGE_SIZE, {}, (page) =>
      page.some((workout) => localDate(workout.start_time) < from),
    );
    return all.filter((workout) => {
      const day = localDate(workout.start_time);
      return day >= from && day <= to;
    });
  }

  async getLatestWorkout(): Promise<Raw | undefined> {
    const response = await this.get<Raw>('/v1/workouts', { page: 1, pageSize: 1 });
    return (response.workouts ?? [])[0];
  }

  async getWorkout(id: string): Promise<Raw> {
    const response = await this.get<Raw>(`/v1/workouts/${encodeURIComponent(id)}`);
    return response.workout ?? response;
  }

  async getWorkoutCount(): Promise<number> {
    const response = await this.get<Raw>('/v1/workouts/count');
    return response.workout_count ?? 0;
  }

  async getExerciseTemplates(): Promise<Raw[]> {
    if (!this.templates) {
      this.templates = await this.collectPages('/v1/exercise_templates', 'exercise_templates', TEMPLATE_PAGE_SIZE, {}, () => false);
    }
    return this.templates;
  }

  async getExerciseHistory(templateId: string, from?: string, to?: string): Promise<Raw[]> {
    const response = await this.get<Raw>(`/v1/exercise_history/${encodeURIComponent(templateId)}`, {
      start_date: from ? `${from}T00:00:00Z` : undefined,
      end_date: to ? `${to}T23:59:59Z` : undefined,
    });
    return response.exercise_history ?? [];
  }

  getRoutines(): Promise<Raw[]> {
    return this.collectPages('/v1/routines', 'routines', LIST_PAGE_SIZE, {}, () => false);
  }

  getRoutineFolders(): Promise<Raw[]> {
    return this.collectPages('/v1/routine_folders', 'routine_folders', LIST_PAGE_SIZE, {}, () => false);
  }

  async getBodyMeasurements(from: string, to: string): Promise<Raw[]> {
    const all = await this.collectPages('/v1/body_measurements', 'body_measurements', LIST_PAGE_SIZE, {}, (page) =>
      page.some((entry) => String(entry.date ?? '').slice(0, 10) < from),
    );
    return all.filter((entry) => {
      const day = String(entry.date ?? '').slice(0, 10);
      return day >= from && day <= to;
    });
  }
}
