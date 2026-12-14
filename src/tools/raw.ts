import { z } from 'zod';
import { defineTool } from './define';

const ALLOWED_PREFIX = '/v1/';

export const hevyApi = defineTool({
  name: 'hevy_api',
  title: 'Raw Hevy API (read-only)',
  description:
    'Read-only escape hatch: GET any Hevy API path under /v1/ (for example /v1/workouts/count or /v1/workouts/events) and return the raw JSON. Prefer the other tools; they trim the data and use friendly units.',
  input: {
    path: z.string().describe('API path starting with /v1/, for example /v1/workouts/count.'),
    params: z.record(z.union([z.string(), z.number(), z.boolean()])).optional().describe('Query parameters, for example {"page": 1, "pageSize": 5}.'),
  },
  run: async ({ path, params }, { client }) => {
    if (!path.startsWith(ALLOWED_PREFIX) || path.includes('..')) throw new Error(`Path must start with ${ALLOWED_PREFIX}.`);
    return client.get(path, params ?? {});
  },
});
