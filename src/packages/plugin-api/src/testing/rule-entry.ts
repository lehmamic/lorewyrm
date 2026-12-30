import type { Entry, LocalizedText } from '../v1/schema-types.ts';

const fields = [
  'id',
  'type',
  'name',
  'description',
  'summary',
  'tags',
  'data',
  'choices',
  'grants',
  'rolls',
  'progression',
  'prerequisites',
  'params',
  'capacity',
  'contents',
  'rollTable',
] as const;

type RuleEntry = Pick<Entry, (typeof fields)[number]>;

function filled(text: LocalizedText): LocalizedText {
  return Object.fromEntries(Object.entries(text).filter(([, value]) => value.trim() !== '')) as LocalizedText;
}

export function toRuleEntry(entry: Entry): RuleEntry {
  const variant = entry.variants?.find(({ source }) => source === entry.sources?.[0]?.source);
  const description = variant ? variant.description : entry.description;
  const summary = variant ? variant.summary : entry.summary;
  const read: Entry = {
    ...entry,
    name: filled(variant?.name ?? entry.name),
    description: description && filled(description),
    summary: summary && filled(summary),
    tags: entry.tags?.length ? entry.tags : undefined,
  };
  return Object.fromEntries(
    fields.filter((field) => read[field] !== undefined).map((field) => [field, read[field]]),
  ) as RuleEntry;
}
