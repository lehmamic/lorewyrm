import type { TracedEntry } from '@lorewyrm/plugin-api';

import { type ChosenList, ownerOfKey } from './chosen-lists';

export type PlacementField = { id: string; tab: string | null; isGrouped: boolean; entryIds: readonly string[] };

export type Placement = { kind: 'field'; fieldId: string } | { kind: 'tab'; tabId: string } | { kind: 'sheet' };

function grantedBy(owner: string, traced: readonly Pick<TracedEntry, 'id' | 'sources'>[]): string[] {
  return traced
    .filter(({ sources }) => sources.some(({ from }) => from === owner || from.startsWith(`${owner}#`)))
    .map(({ id }) => id);
}

export function placementOf(
  list: Pick<ChosenList, 'members'>,
  fields: readonly PlacementField[],
  traced: readonly Pick<TracedEntry, 'id' | 'sources'>[],
  defaultTab: string | null,
): Placement {
  const grouped = fields.find(({ isGrouped }) => isGrouped);
  if (grouped) {
    return { kind: 'field', fieldId: grouped.id };
  }
  const owner = ownerOfKey(list.members[0]!.key);
  const granted = owner ? grantedBy(owner, traced) : [];
  const near = fields.find(({ entryIds }) => entryIds.some((id) => granted.includes(id)));
  const tabId = near?.tab ?? defaultTab;
  return tabId ? { kind: 'tab', tabId } : { kind: 'sheet' };
}
