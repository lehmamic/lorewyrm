import type { Dispatch } from 'react';

import type { CharacterDraft, OpenChoice, PluginPack, StepIssue } from '@dm-tool/system-api';

import { ChoiceField } from './choices/choice-field';
import { choiceError } from './issues';
import type { WorkflowDraftAction } from './workflow-draft';

type ChoiceListProps = {
  choices: readonly OpenChoice[];
  issues: readonly StepIssue[];
  character: CharacterDraft;
  pack: PluginPack;
  dispatch: Dispatch<WorkflowDraftAction>;
};

export function ChoiceList({ choices, issues, ...context }: ChoiceListProps) {
  return choices.map((open) => (
    <ChoiceField key={open.key} open={open} error={choiceError(issues, open.key)} {...context} />
  ));
}
