import { type ReactNode, useCallback } from 'react';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { useCompendiumPeek } from '../compendium/compendium-peek-context';
import { EntryName } from '../links/entry-name';
import { useFindEntry } from './use-find-entry';

export function useValueEntry(pack: PluginPack): (valueKey: string) => string | undefined {
  const find = useFindEntry(pack);
  const peek = useCompendiumPeek();

  return useCallback(
    (valueKey) => {
      const entryId = pack.values?.[valueKey]?.entry;
      return peek && entryId && find(entryId) ? entryId : undefined;
    },
    [find, pack, peek],
  );
}

type ValueNameProps = { pack: PluginPack; valueKey: string; isInText?: boolean; children: ReactNode };

export function ValueName({ pack, valueKey, isInText, children }: ValueNameProps): ReactNode {
  const entryId = useValueEntry(pack)(valueKey);

  return entryId ? (
    <EntryName entryId={entryId} isInText={isInText}>
      {children}
    </EntryName>
  ) : (
    children
  );
}
