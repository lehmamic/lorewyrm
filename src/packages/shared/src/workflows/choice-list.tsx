import type { Dispatch } from 'react';

import type { CharacterDraft, PluginPack, StepIssue, StepOptions } from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../character-sheet/use-character-sheet';
import type { ShownChoice } from './bonus-choices';
import { ChoiceField } from './choices/choice-field';
import { tileBonuses } from './choices/tile-bonus';
import { choiceError } from './issues';
import type { WorkflowDraftAction } from './workflow-draft';

type ChoiceListProps = {
  choices: readonly ShownChoice[];
  states: StepOptions['states'];
  issues: readonly StepIssue[];
  character: CharacterDraft;
  pack: PluginPack;
  pluginId: string;
  sheet: CharacterSheetData | null;
  dispatch: Dispatch<WorkflowDraftAction>;
};

export function ChoiceList({ choices, states, issues, ...context }: ChoiceListProps) {
  return choices.map((open) => (
    <ChoiceField
      key={open.key}
      open={open}
      state={states?.[open.key]}
      error={choiceError(issues, open.key)}
      bonuses={tileBonuses(open, states, issues)}
      {...context}
    />
  ));
}
