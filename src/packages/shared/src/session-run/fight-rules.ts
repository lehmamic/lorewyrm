import { useMemo } from 'react';

import type { Initiative, PluginPack } from '@lorewyrm/plugin-api';

import type { ConditionOption } from '../character-sheet/condition-list';
import { useOfferedEntries } from '../rule-engine/rule-entries/use-offered-entries';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';

export type ConditionCatalog = {
  options: readonly ConditionOption[];
  levels: { readonly [id: string]: number } | undefined;
  nameOf: (entryId: string) => string;
  idOf: (entryId: string) => string;
};

export type FightRules = { initiative: Initiative | null; conditions: ConditionCatalog | null };

export const noFightRules: FightRules = { initiative: null, conditions: null };

export function useFightRules(pack: PluginPack): FightRules {
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const field = useMemo(
    () => pack.sheet?.sections.flatMap(({ fields }) => fields).find(({ widget }) => widget === 'conditions'),
    [pack],
  );
  const { items } = useOfferedEntries(pack, field?.from);

  return {
    initiative: pack.initiative ?? null,
    conditions: field
      ? {
          options: items.map(({ entry }) => ({ value: entry.id, label: localize(entry.name) })),
          levels: field.levels,
          idOf: (entryId) => find(entryId)?.id ?? entryId,
          nameOf: (entryId) => {
            const entry = find(entryId);
            return entry ? localize(entry.name) : entryId;
          },
        }
      : null,
  };
}
