type Raw = Record<string, any>;

function normalize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

function score(template: Raw, query: string, words: string[]): number {
  const title = String(template.title ?? '').toLowerCase();
  const titleWords = normalize(title);
  if (title === query) return 100;
  if (!words.every((word) => titleWords.some((titleWord) => titleWord.startsWith(word)))) return 0;
  if (title.startsWith(query)) return 80;
  if (title.includes(query)) return 60;
  return 40 - Math.min(titleWords.length, 20) + (template.is_custom ? 1 : 0);
}

export function rankTemplates(templates: Raw[], query: string, muscle?: string): Raw[] {
  const needle = query.trim().toLowerCase();
  const words = normalize(needle);
  const muscleNeedle = muscle?.trim().toLowerCase();
  return templates
    .filter((template) => !muscleNeedle || String(template.primary_muscle_group ?? '').toLowerCase().includes(muscleNeedle))
    .map((template) => ({ template, score: words.length ? score(template, needle, words) : 1 }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || String(a.template.title).localeCompare(String(b.template.title)))
    .map((entry) => entry.template);
}

export function describeTemplate(template: Raw) {
  return {
    id: template.id,
    title: template.title,
    type: template.type,
    primaryMuscle: template.primary_muscle_group,
    secondaryMuscles: template.secondary_muscle_groups?.length ? template.secondary_muscle_groups : undefined,
    custom: template.is_custom ? true : undefined,
  };
}
