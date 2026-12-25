import type { CharacterDraft, PluginPack, SheetTab } from '@lorewyrm/plugin-api';

import type { LoadStatus } from '../rule-engine/rule-entries/load-status';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { usedEntries } from './sheet-content';
import { shownTabs } from './sheet-layout';
import { needsRolls, useCharacterSheet } from './use-character-sheet';

export type ShownSheet = { tabs: SheetTab[]; entries: LoadStatus; hasFailed: boolean };

type ShownSheetInput = { pack: PluginPack; pluginId: string; character: CharacterDraft };

export function useShownSheet({ pack, pluginId, character }: ShownSheetInput): ShownSheet | null {
  const find = useFindEntry(pack);
  const data = useCharacterSheet(pluginId, character, needsRolls(pack.sheet?.sections ?? []));
  const entries = useLoadRuleEntries(usedEntries(character, data));

  if (!data) {
    return null;
  }
  const tabs = pack.sheet ? shownTabs(pack.sheet, { character, data, find }) : [];

  return { tabs, entries, hasFailed: data.hasFailed };
}
