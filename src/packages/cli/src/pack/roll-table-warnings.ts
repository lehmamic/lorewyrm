import { type Entry, rollTableErrors, unknownRollTableEntries } from '@lorewyrm/plugin-api';

import { displayPath } from '../read-json.ts';

const namedIds = 5;

/** Fails for a circle or a wrong target that only the pack and the plugin together have. */
export function requireValidRollTables(directory: string, entries: readonly Entry[], ofPlugin: readonly Entry[]): void {
  const together = new Map([...ofPlugin, ...entries].map((entry) => [entry.id, entry]));
  const before = new Set(rollTableErrors(ofPlugin));
  const problems = rollTableErrors([...together.values()]).filter((problem) => !before.has(problem));
  if (problems.length > 0) {
    throw new Error(
      `The content pack in ${displayPath(directory)} is invalid:\n${problems.map((problem) => `- ${problem}`).join('\n')}`,
    );
  }
}

/** Warnings only, as an entry of a table can come from another pack. */
export function rollTableWarnings(
  entries: readonly Entry[],
  known: readonly Entry[],
  where: string,
  hint = '',
): string[] {
  const ids = new Set<string>(known.flatMap(({ id, replaces = [] }) => [id, ...replaces]));
  const unknown = [...new Set(unknownRollTableEntries(entries, ids).map(({ entry }) => entry))].sort();
  if (unknown.length === 0) {
    return [];
  }
  const listed = `${unknown.slice(0, namedIds).join(', ')}${unknown.length > namedIds ? ', …' : ''}`;
  const count = unknown.length === 1 ? '1 entry named by tables is' : `${unknown.length} entries named by tables are`;
  return [
    `Warning: ${count} not in ${where} (${listed}). The app shows only the id until a pack that has it is installed.${hint}`,
  ];
}
