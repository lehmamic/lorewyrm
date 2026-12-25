import { useMemo } from 'react';

import type { Initiative, PluginPack } from '@lorewyrm/plugin-api';

import { type ConditionCatalog, conditionFieldOf, useConditionCatalog } from '../character-sheet/use-condition-catalog';

export type FightRules = { initiative: Initiative | null; conditions: ConditionCatalog | null };

export const noFightRules: FightRules = { initiative: null, conditions: null };

export function useFightRules(pack: PluginPack): FightRules {
  const field = useMemo(() => conditionFieldOf(pack), [pack]);
  const catalog = useConditionCatalog(pack, field);

  return { initiative: pack.initiative ?? null, conditions: field ? catalog : null };
}
