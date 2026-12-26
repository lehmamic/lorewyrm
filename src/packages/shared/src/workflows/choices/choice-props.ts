import type { Dispatch } from 'react';

import type {
  CharacterDraft,
  Choice,
  ChoiceSelection,
  ChoiceState,
  OwnedOption,
  PluginPack,
} from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../../character-sheet/use-character-sheet';
import type { WorkflowDraftAction } from '../workflow-draft';

export type NewPicksLimit = { former: readonly string[]; max: number; reason: string };

export type ChoiceProps<TType extends Choice['type']> = {
  choiceKey: string;
  choice: Extract<Choice, { type: TType }>;
  label: string;
  selection: ChoiceSelection | undefined;
  state: ChoiceState | undefined;
  owned: readonly OwnedOption[];
  character: CharacterDraft;
  pack: PluginPack;
  pluginId: string;
  sheet: CharacterSheetData | null;
  newPicks?: NewPicksLimit;
  memberKeys?: readonly string[];
  dispatch: Dispatch<WorkflowDraftAction>;
};
