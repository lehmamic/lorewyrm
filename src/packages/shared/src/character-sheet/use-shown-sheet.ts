import type { CharacterDraft, DerivedStats, PluginPack } from '@lorewyrm/plugin-api';

import type { LoadStatus } from '../rule-engine/rule-entries/load-status';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { usedEntries } from './sheet-content';
import { needsRolls, useCharacterSheet } from './use-character-sheet';

export type ShownSheet = { entries: LoadStatus; hasFailed: boolean; stats: DerivedStats };

type ShownSheetInput = { pack: PluginPack; pluginId: string; character: CharacterDraft };

export function useShownSheet({ pack, pluginId, character }: ShownSheetInput): ShownSheet | null {
  const data = useCharacterSheet(pluginId, character, needsRolls(pack.sheet?.sections ?? []));
  const entries = useLoadRuleEntries(usedEntries(character, data, pack.entryViews));

  if (!data) {
    return null;
  }
  return { entries, hasFailed: data.hasFailed, stats: data.stats };
}
