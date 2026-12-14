import { defineTool } from './define';
import { rangeFields, resolveRange } from './dates';
import { compact } from './format';
import { weight, type WeightUnit } from './summaries';

type Raw = Record<string, any>;

const MASS_FIELDS = new Set(['weight_kg', 'lean_mass_kg']);

export function summarizeMeasurement(entry: Raw, unit: WeightUnit) {
  const result: Record<string, unknown> = { date: String(entry.date ?? '').slice(0, 10) };
  for (const [key, value] of Object.entries(entry)) {
    if (key === 'date' || typeof value !== 'number') continue;
    if (MASS_FIELDS.has(key)) result[key.replace('_kg', unit === 'lb' ? '_lb' : '_kg')] = weight(value, unit);
    else result[key] = value;
  }
  return compact(result);
}

export const body = defineTool({
  name: 'body_measurements',
  title: 'Body measurements',
  description:
    'Body measurements logged in Hevy, newest first: body weight, lean mass, body fat percent and tape measurements (neck, shoulders, chest, arms, waist, hips, thighs, calves). Defaults to the last 90 days.',
  input: rangeFields,
  run: async ({ from, to, days }, { client }) => {
    const range = resolveRange({ from, to, days }, 90);
    const entries = await client.getBodyMeasurements(range.from, range.to);
    return {
      from: range.from,
      to: range.to,
      weightUnit: client.weightUnit,
      measurements: entries.map((entry) => summarizeMeasurement(entry, client.weightUnit)),
    };
  },
});
