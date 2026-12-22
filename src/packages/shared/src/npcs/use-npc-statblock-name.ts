import { useLingui } from '@lingui/react/macro';

import type { EntryLabel } from '../compendium/use-entry-names';
import { StatblockSourceKind } from '../statblocks/statblock-source';
import type { NpcStatblockChoice } from './npc-draft';

export function useNpcStatblockName(
  statblock: NpcStatblockChoice | null,
  statblocks: ReadonlyArray<{ readonly id: string; readonly name: string }>,
  entryNames: ReadonlyMap<string, EntryLabel>,
): string {
  const { t } = useLingui();

  if (!statblock) {
    return '';
  }
  if (statblock.kind === StatblockSourceKind.Character) {
    return statblock.name ?? t`Character sheet`;
  }
  const known =
    statblock.kind === StatblockSourceKind.Statblock
      ? statblocks.find(({ id }) => id === statblock.id)?.name
      : entryNames.get(statblock.id)?.name;

  return statblock.name ?? known ?? t`Stat block that no longer exists`;
}
