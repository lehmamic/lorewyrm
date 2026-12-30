import { useMemo } from 'react';

import type { CharacterDraft, PluginPack } from '@lorewyrm/plugin-api';

import { type ChosenList, chosenLists } from '../../features/chosen-lists';
import { offeredChoices } from '../../features/offered-choices';
import type { PackFind } from '../../rule-engine/pack-find';
import { useChoiceChanges } from '../choice-changes-context';

export function useSheetLists(pack: PluginPack, character: CharacterDraft, find: PackFind): readonly ChosenList[] {
  const { lists } = useChoiceChanges();

  return useMemo(() => {
    if (lists) {
      return lists;
    }
    const workflow = pack.workflows?.find(({ kind }) => kind === 'create');
    return workflow
      ? chosenLists(offeredChoices(workflow, character, find), character, pack.sheet?.rests ?? [], find)
      : [];
  }, [character, find, lists, pack]);
}
