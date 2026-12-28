import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { useArticleLabels } from '../articles/use-article-labels';
import { useEntryTypeLabels } from '../compendium/use-entry-type-labels';
import { LinkKind } from './link-kind';
import { isNpc, type LinkTarget } from './link-target';

export function useTargetKindLabel(): (target: LinkTarget) => string {
  const { t } = useLingui();
  const { categoryLabel } = useArticleLabels();
  const { typeLabel } = useEntryTypeLabels();

  return useCallback(
    (target) => {
      switch (target.kind) {
        case LinkKind.Character:
          return t`Character`;
        case LinkKind.Statblock:
          return t`Stat block`;
        case LinkKind.Compendium:
          return typeLabel(target.category ?? '', target.typeDefinition ?? null);
        default:
          return isNpc(target) ? t`NPC` : categoryLabel(target.category ?? '');
      }
    },
    [categoryLabel, t, typeLabel],
  );
}
