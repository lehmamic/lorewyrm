import { type CharacterDraft, type FindEntry, traceEntries } from '@lorewyrm/plugin-api';

import { reduceWithEntries, type WorkflowDraftAction, type WorkflowDraftState } from '../workflows/workflow-draft';
import type { PickMember } from './chosen-lists';
import { answersOfReturned, type Made } from './list-selection';

export type ChangeDraftAction = { action: WorkflowDraftAction; members?: readonly PickMember[] };

function withReturnedAnswers(
  before: CharacterDraft,
  after: CharacterDraft,
  former: Made,
  find: FindEntry,
): CharacterDraft {
  const madeOf = (character: CharacterDraft): Made => ({
    choices: character.choices,
    traced: traceEntries(character, find),
  });
  const start = madeOf(before);
  let character = after;
  for (;;) {
    const answers = answersOfReturned(start, madeOf(character), former);
    if (Object.keys(answers).length === 0) {
      return character;
    }
    character = { ...character, choices: { ...character.choices, ...answers } };
  }
}

export function reduceChange(
  state: WorkflowDraftState,
  { action, members }: ChangeDraftAction,
  former: Made,
  find: FindEntry,
): WorkflowDraftState {
  const joined =
    action.type === 'choose' && members ? { ...action, joined: { members, former: former.choices } } : action;
  const reduced = reduceWithEntries(state, joined, find);
  return { ...reduced, character: withReturnedAnswers(state.character, reduced.character, former, find) };
}
