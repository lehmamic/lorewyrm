import type { RollTable } from '@lorewyrm/plugin-api';

import { byEntryId } from '../compendium/by-entry-id';
import type { TableEntries, TableEntry } from './table-entry';

export const entryChunk = 200;

export function namedIn(table: RollTable | null | undefined): string[] {
  return (table?.rows ?? []).flatMap(({ results }) =>
    results.flatMap((result) => ('entry' in result ? [result.entry] : 'table' in result ? [result.table] : [])),
  );
}

// Everything that rolling on these tables can name, breadth first, so that a roll needs no request.
export async function loadTableEntries(
  rootIds: readonly string[],
  load: (ids: string[]) => Promise<readonly TableEntry[]>,
): Promise<TableEntries> {
  const loaded: TableEntry[] = [];
  const seen = new Set(rootIds);
  let wanted = [...seen];

  while (wanted.length > 0) {
    const chunks = Array.from({ length: Math.ceil(wanted.length / entryChunk) }, (_, index) =>
      wanted.slice(index * entryChunk, (index + 1) * entryChunk),
    );
    const found = (await Promise.all(chunks.map((chunk) => load(chunk)))).flat();
    loaded.push(...found);
    wanted = [...new Set(found.flatMap(({ table }) => namedIn(table)))].filter((id) => !seen.has(id));
    wanted.forEach((id) => seen.add(id));
  }

  return byEntryId(loaded, (entry) => entry);
}
