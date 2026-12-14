import { z } from 'zod';
import { rangeFields, resolveRange } from './dates';
import { defineTool } from './define';
import { summarizeProgress } from './summaries';
import { describeTemplate, rankTemplates } from './templates';

const DEFAULT_DAYS = 90;
const MAX_ALSO_MATCHED = 8;
const MAX_SESSIONS = 40;

export const exerciseProgress = defineTool({
  name: 'exercise_progress',
  title: 'Exercise progress',
  description:
    'Progress on one lift over time from Hevy: every session with sets, top set, estimated 1RM and volume, plus first versus latest estimated 1RM, best 1RM and heaviest set. Pass the exercise name (for example "bench press") or its template id. If the name matches several exercises the best match is used and the other matches are listed in `alsoMatched`, so call again with a template id to switch. Defaults to the last 90 days.',
  input: {
    exercise: z.string().describe('Exercise name or Hevy exercise template id.'),
    ...rangeFields,
    sessions: z.number().int().min(1).max(MAX_SESSIONS).optional().describe('How many recent sessions to list. Default 12.'),
  },
  run: async ({ exercise, from, to, days, sessions }, { client }) => {
    const range = resolveRange({ from, to, days }, DEFAULT_DAYS);
    const templates = await client.getExerciseTemplates();
    const exact = templates.find((template) => template.id === exercise);
    const matches = exact ? [exact] : rankTemplates(templates, exercise);
    if (matches.length === 0) return { error: `No exercise matches "${exercise}". Try the exercise_search tool with a shorter name.` };
    const chosen = matches[0]!;
    const rows = await client.getExerciseHistory(chosen.id, range.from, range.to);
    return {
      exercise: describeTemplate(chosen),
      alsoMatched: matches.length > 1 ? matches.slice(1, MAX_ALSO_MATCHED).map((template) => `${template.title} (${template.id})`) : undefined,
      from: range.from,
      to: range.to,
      weightUnit: client.weightUnit,
      ...summarizeProgress(rows, client.weightUnit, sessions ?? 12),
    };
  },
});
