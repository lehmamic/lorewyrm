import type { Dispatch } from 'react';

import type { CharacterDraft, PluginPack, StepIssue, StepOptions, Workflow } from '@lorewyrm/plugin-api';

import type { CharacterSheetData } from '../character-sheet/use-character-sheet';
import type { OfferedChoice } from '../features/offered-choices';
import type { ShownChoice } from './bonus-choices';
import { ChoiceField } from './choices/choice-field';
import { JoinedChoiceField } from './choices/joined-choice-field';
import { tileBonuses } from './choices/tile-bonus';
import { choiceError } from './issues';
import { lockedPicksOf } from './locked-picks';
import { useStepInputs } from './step-inputs';
import type { WorkflowDraftAction } from './workflow-draft';

type ChoiceListProps = {
  workflow: Workflow;
  choices: readonly ShownChoice[];
  offered?: readonly OfferedChoice[];
  states: StepOptions['states'];
  issues: readonly StepIssue[];
  character: CharacterDraft;
  pack: PluginPack;
  pluginId: string;
  sheet: CharacterSheetData | null;
  title?: string;
  shownBelow?: ReadonlySet<string>;
  dispatch: Dispatch<WorkflowDraftAction>;
};

export function ChoiceList({ workflow, choices, offered = [], states, issues, dispatch, ...context }: ChoiceListProps) {
  const kept = useStepInputs().kept?.choices;
  const former = kept && Object.keys(kept).length > 0 ? kept : context.character.choices;

  return choices.map((open) => {
    const { key, members } = open;
    const lockedPicks = (members ?? [open]).flatMap((one) => lockedPicksOf(one, workflow, kept, states));
    if (!members) {
      return (
        <ChoiceField
          key={key}
          open={open}
          state={states?.[key]}
          error={choiceError(issues, key)}
          offered={offered}
          lockedPicks={lockedPicks}
          states={states}
          bonuses={tileBonuses(open, states, issues)}
          dispatch={dispatch}
          {...context}
        />
      );
    }
    return (
      <JoinedChoiceField
        key={key}
        members={members}
        states={states}
        offered={offered}
        lockedPicks={lockedPicks}
        error={members.map((member) => choiceError(issues, member.key)).find(Boolean)}
        dispatch={(action) => dispatch(action.type === 'choose' ? { ...action, joined: { members, former } } : action)}
        {...context}
      />
    );
  });
}
