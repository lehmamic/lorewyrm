import type { FindEntry } from '@lorewyrm/plugin-api';

import { nestedChoiceKeys } from '../workflows/nested-choice-keys';
import { reduceWithEntries, type WorkflowDraftAction, type WorkflowDraftState } from '../workflows/workflow-draft';
import type { ChosenList } from './chosen-lists';
import { picksOf, restoredFollowUps, splitPicks } from './list-selection';

export function reduceChange(
  state: WorkflowDraftState,
  action: WorkflowDraftAction,
  lists: readonly ChosenList[],
  former: WorkflowDraftState['character']['choices'],
  find: FindEntry,
): WorkflowDraftState {
  const list = action.type === 'choose' ? lists.find(({ changing }) => changing[0]?.key === action.key) : undefined;
  if (action.type !== 'choose' || !list) {
    return reduceWithEntries(state, action, find);
  }
  const split = splitPicks(list.changing, state.character.choices, former, picksOf(action.selection ?? undefined));
  const reduced = split.reduce((current, { key, selection }, index) => {
    const { choice } = list.changing[index]!;
    const drops = nestedChoiceKeys(key, choice.options ?? [], picksOf(selection ?? undefined));
    return reduceWithEntries(
      current,
      { type: 'choose', key, selection, drops, resets: index === 0 ? action.resets : undefined },
      find,
    );
  }, state);
  const choices = restoredFollowUps(list.changing, reduced.character.choices, former);
  return { ...reduced, character: { ...reduced.character, choices } };
}
