import { onOneLineWithoutControlCharacters } from '../one-line.ts';
import type { PackOverview } from './pack-overview.ts';

const columns = [
  ['overridden', 'overridden'],
  ['omitted', 'omitted'],
  ['fromPlugin', 'from the plugin'],
] as const;

export function overviewLines({ packId, version, entries, fields }: PackOverview, withIds: boolean): string[] {
  const title = `${packId} ${version}: ${entries} ${entries === 1 ? 'entry' : 'entries'} of a book also in the free rules of the plugin`;
  if (fields.length === 0) {
    return [onOneLineWithoutControlCharacters(title)];
  }
  const width = Math.max('field'.length, ...fields.map(({ field }) => field.length));
  return [
    title,
    `  ${'field'.padEnd(width)}  ${columns.map(([, label]) => label).join('  ')}`,
    ...fields.flatMap((field) => [
      `  ${field.field.padEnd(width)}  ${columns.map(([state, label]) => String(field[state].length).padStart(label.length)).join('  ')}`,
      ...(withIds
        ? columns
            .filter(([state]) => field[state].length > 0)
            .map(([state, label]) => `    ${label}: ${field[state].join(', ')}`)
        : []),
    ]),
  ].map(onOneLineWithoutControlCharacters);
}

export function lostTagWarnings({ packId, lostTags }: PackOverview): string[] {
  return lostTags.map(({ entryId, tag }) =>
    onOneLineWithoutControlCharacters(
      `Warning: ${packId}: ${entryId} has no tag ${tag}, which it has in the plugin, so a choice no longer offers it. Add the tag to the pack.`,
    ),
  );
}

export function omitProblems({ omitsWithoutEffect }: PackOverview): string[] {
  return omitsWithoutEffect.map(({ entryId, field }) =>
    onOneLineWithoutControlCharacters(
      `${entryId}: ${field} in omits has no effect. The entry has no such field in the free rules of the plugin, the pack has it itself, or a wider omits names it already. Take it out.`,
    ),
  );
}
