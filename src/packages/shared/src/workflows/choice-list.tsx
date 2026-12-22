import type { Dispatch } from 'react';

import type { CharacterDraft, OpenChoice, PluginPack, StepIssue } from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../character-sheet/use-character-sheet';
import { ChoiceField } from './choices/choice-field';
import { choiceError } from './issues';
import type { WorkflowDraftAction } from './workflow-draft';

type ChoiceListProps = {
  choices: readonly OpenChoice[];
  issues: readonly StepIssue[];
  character: CharacterDraft;
  pack: PluginPack;
  pluginId: string;
  sheet: CharacterSheetData | null;
  dispatch: Dispatch<WorkflowDraftAction>;
};

export function ChoiceList({ choices, issues, ...context }: ChoiceListProps) {
  return choices.map((open) => (
    <ChoiceField key={open.key} open={open} error={choiceError(issues, open.key)} {...context} />
  ));
}
