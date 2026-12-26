import { useCallback } from 'react';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { type ChosenList, listLabel } from '../features/chosen-lists';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';

export function useListsName(pack: PluginPack): (lists: readonly ChosenList[]) => string {
  const localize = useLocalize();
  const find = useFindEntry(pack);

  return useCallback(
    (lists) => {
      const [first] = lists;
      const feature = lists.length > 1 && first!.featureId ? find(first!.featureId) : null;
      return localize(feature?.name ?? listLabel(first!));
    },
    [find, localize],
  );
}
