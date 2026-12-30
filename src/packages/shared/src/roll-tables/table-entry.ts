import type { RollTable } from '@lorewyrm/plugin-api';

import type { EntryRarity } from '../compendium/entry-rarity';
import { isJsonObject, parseJson } from '../compendium/parse-json';

export type TableEntry = {
  id: string;
  replacedIds: readonly string[];
  name: string;
  rarity: EntryRarity | null;
  restricted: boolean;
  table: RollTable | null;
};

export type TableEntries = ReadonlyMap<string, TableEntry>;

export function parseRollTable(json: string | null | undefined): RollTable | null {
  const table = parseJson(json);

  return isJsonObject(table) && typeof table.dice === 'string' && Array.isArray(table.rows)
    ? (table as unknown as RollTable)
    : null;
}

export function openTableOf(entries: TableEntries, id: string): RollTable | null {
  const entry = entries.get(id);

  return entry && !entry.restricted ? entry.table : null;
}
