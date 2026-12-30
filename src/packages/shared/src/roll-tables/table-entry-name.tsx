import { useLingui } from '@lingui/react/macro';
import { Lock } from 'lucide-react';

import { VisuallyHidden } from '@lorewyrm/design-system';

import { LootLink } from '../loot/loot-list';
import { LockedName } from './roll-table.styled';
import type { TableEntries } from './table-entry';

// A link to the entry, only the name of a locked one, or that it is not known.
export function TableEntryName({ id, entries }: { id: string; entries: TableEntries }) {
  const { t } = useLingui();
  const entry = entries.get(id);

  if (!entry) {
    return t`Unknown entry (${id})`;
  }

  return entry.restricted ? (
    <LockedName>
      <Lock aria-hidden />
      {entry.name}
      <VisuallyHidden> ({t`locked`})</VisuallyHidden>
    </LockedName>
  ) : (
    <LootLink entryId={entry.id} name={entry.name} rarity={entry.rarity} />
  );
}
