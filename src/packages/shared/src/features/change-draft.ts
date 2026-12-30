import type { CharacterDraft } from '@lorewyrm/plugin-api';

import { traceEntries } from '../rule-engine/character-entries';
import type { PackFind } from '../rule-engine/pack-find';
import { reduceWithEntries, type WorkflowDraftAction, type WorkflowDraftState } from '../workflows/workflow-draft';
import type { PickMember } from './chosen-lists';
import { answersOfReturned, type Made } from './list-selection';

export type ChangeDraftAction = { action: WorkflowDraftAction; members?: readonly PickMember[] };

function withReturnedAnswers(
  before: CharacterDraft,
  after: CharacterDraft,
  former: Made,
  find: PackFind,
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
  find: PackFind,
): WorkflowDraftState {
  const joined =
    action.type === 'choose' && members ? { ...action, joined: { members, former: former.choices } } : action;
  const reduced = reduceWithEntries(state, joined, find);
  return { ...reduced, character: withReturnedAnswers(state.character, reduced.character, former, find) };
}
