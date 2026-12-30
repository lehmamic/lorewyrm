import { useMemo } from 'react';

import type { Initiative, PluginPack } from '@lorewyrm/plugin-api';

import { type ConditionCatalog, conditionFieldOf, useConditionCatalog } from '../character-sheet/use-condition-catalog';

export type FightRules = { initiative: Initiative | null; conditions: ConditionCatalog | null; hasInventory: boolean };

export const noFightRules: FightRules = { initiative: null, conditions: null, hasInventory: false };

export function hasInventoryWidget(pack: PluginPack): boolean {
  return pack.sheet?.sections.some(({ fields }) => fields.some(({ widget }) => widget === 'inventory')) ?? false;
}

export function useFightRules(pack: PluginPack): FightRules {
  const field = useMemo(() => conditionFieldOf(pack), [pack]);
  const catalog = useConditionCatalog(pack, field);

  return {
    initiative: pack.initiative ?? null,
    conditions: field ? catalog : null,
    hasInventory: hasInventoryWidget(pack),
  };
}
