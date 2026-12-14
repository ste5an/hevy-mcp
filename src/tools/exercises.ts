import { z } from 'zod';
import { defineTool } from './define';
import { describeTemplate, rankTemplates } from './templates';

const MAX_RESULTS = 25;

export const exerciseSearch = defineTool({
  name: 'exercise_search',
  title: 'Find exercises',
  description:
    'Search the Hevy exercise library (built-in and custom exercises) by name and optionally primary muscle group. Returns template ids, type and muscle groups. Use it to get the id for `exercise_progress` or to see what exists for a muscle.',
  input: {
    query: z.string().optional().describe('Part of the exercise name, for example "row" or "romanian deadlift".'),
    muscle: z.string().optional().describe('Primary muscle group filter, for example "quadriceps" or "lats".'),
    limit: z.number().int().min(1).max(MAX_RESULTS).optional().describe('Maximum results. Default 15.'),
  },
  run: async ({ query, muscle, limit }, { client }) => {
    const templates = await client.getExerciseTemplates();
    const matches = rankTemplates(templates, query ?? '', muscle);
    return { total: matches.length, exercises: matches.slice(0, limit ?? 15).map(describeTemplate) };
  },
});
