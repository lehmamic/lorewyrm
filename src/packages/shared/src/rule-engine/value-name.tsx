import type { ReactNode } from 'react';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { EntryName } from '../links/entry-name';
import { useFindEntry } from './use-find-entry';

type ValueNameProps = { pack: PluginPack; valueKey: string; children: ReactNode };

export function ValueName({ pack, valueKey, children }: ValueNameProps): ReactNode {
  const find = useFindEntry(pack);
  const entryId = pack.values?.[valueKey]?.entry;

  return entryId && find(entryId) ? <EntryName entryId={entryId}>{children}</EntryName> : children;
}
