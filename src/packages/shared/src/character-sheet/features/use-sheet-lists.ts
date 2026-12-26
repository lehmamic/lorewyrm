import { useMemo } from 'react';

import type { CharacterDraft, FindEntry, PluginPack } from '@lorewyrm/plugin-api';

import { type ChosenList, chosenLists } from '../../features/chosen-lists';
import { offeredChoices } from '../../features/offered-choices';
import { useChoiceChanges } from '../choice-changes-context';

export function useSheetLists(pack: PluginPack, character: CharacterDraft, find: FindEntry): readonly ChosenList[] {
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
