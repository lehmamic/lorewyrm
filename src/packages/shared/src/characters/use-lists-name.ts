import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { type ChosenList, listLabel } from '../features/chosen-lists';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';

export function useListLabels(): (lists: readonly ChosenList[]) => string {
  const { i18n } = useLingui();
  const localize = useLocalize();

  return useCallback(
    (lists) => {
      const labels = new Set(lists.map((list) => localize(listLabel(list))));
      return new Intl.ListFormat(i18n.locale, { type: 'conjunction' }).format(labels);
    },
    [i18n.locale, localize],
  );
}

export function useListsName(pack: PluginPack): (lists: readonly ChosenList[]) => string {
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const listLabels = useListLabels();

  return useCallback(
    (lists) => {
      const [first] = lists;
      const isOneFeature = lists.length > 1 && lists.every(({ featureId }) => featureId === first!.featureId);
      const feature = isOneFeature && first!.featureId ? find(first!.featureId) : null;
      return feature ? localize(feature.name) : listLabels(lists);
    },
    [find, listLabels, localize],
  );
}
