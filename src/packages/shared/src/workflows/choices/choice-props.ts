import type { Dispatch } from 'react';

import type { CharacterDraft, Choice, ChoiceSelection, PluginPack } from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../../character-sheet/use-character-sheet';
import type { WorkflowDraftAction } from '../workflow-draft';

export type ChoiceProps<TType extends Choice['type']> = {
  choiceKey: string;
  choice: Extract<Choice, { type: TType }>;
  label: string;
  selection: ChoiceSelection | undefined;
  character: CharacterDraft;
  pack: PluginPack;
  pluginId: string;
  sheet: CharacterSheetData | null;
  dispatch: Dispatch<WorkflowDraftAction>;
};
