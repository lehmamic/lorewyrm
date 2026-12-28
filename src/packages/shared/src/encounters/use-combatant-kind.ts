import { useLingui } from '@lingui/react/macro';

import type { CombatantRow } from './combatant-row';

export function useCombatantKind() {
  const { t } = useLingui();

  return ({ entryId, statblockId }: Pick<CombatantRow, 'entryId' | 'statblockId'>) =>
    entryId ? t`Compendium` : statblockId ? t`Own stat block` : t`NPC`;
}
