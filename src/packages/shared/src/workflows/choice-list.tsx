import type { Dispatch } from 'react';

import type { CharacterDraft, OpenChoice, PluginPack, StepIssue, StepOptions } from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../character-sheet/use-character-sheet';
import { bonusesByBase } from './bonus-choices';
import { ChoiceField } from './choices/choice-field';
import { hasScoreCards } from './choices/score-cards';
import { choiceError } from './issues';
import type { WorkflowDraftAction } from './workflow-draft';

type ChoiceListProps = {
  choices: readonly OpenChoice[];
  states: StepOptions['states'];
  issues: readonly StepIssue[];
  character: CharacterDraft;
  pack: PluginPack;
  pluginId: string;
  sheet: CharacterSheetData | null;
  dispatch: Dispatch<WorkflowDraftAction>;
};

export function ChoiceList({ choices, states, issues, ...context }: ChoiceListProps) {
  const bonuses = bonusesByBase(choices, (targets) => hasScoreCards(context.pack, targets));
  const onTiles = new Set([...bonuses.values()].flat().map(({ key }) => key));

  return choices
    .filter(({ key }) => !onTiles.has(key))
    .map((open) => (
      <ChoiceField
        key={open.key}
        open={open}
        state={states?.[open.key]}
        error={choiceError(issues, open.key)}
        bonuses={bonuses.get(open.key)?.map((bonus) => ({
          ...bonus,
          state: states?.[bonus.key],
          error: choiceError(issues, bonus.key),
        }))}
        {...context}
      />
    ));
}
