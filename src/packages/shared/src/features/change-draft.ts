import { type CharacterDraft, type FindEntry, traceEntries } from '@lorewyrm/plugin-api';

import { nestedChoiceKeys } from '../workflows/nested-choice-keys';
import { reduceWithEntries, type WorkflowDraftAction, type WorkflowDraftState } from '../workflows/workflow-draft';
import type { PickMember } from './chosen-lists';
import { answersOfReturned, type Made, picksOf, restoredFollowUps, splitPicks } from './list-selection';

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

function reduceMembers(
  state: WorkflowDraftState,
  action: Extract<WorkflowDraftAction, { type: 'choose' }>,
  members: readonly PickMember[],
  former: Made,
  find: FindEntry,
): WorkflowDraftState {
  const split = splitPicks(members, state.character.choices, former.choices, picksOf(action.selection ?? undefined));
  const nestedKeys = (isOpen: (optionId: string, index: number) => boolean) =>
    members.flatMap(({ key, choice }, index) =>
      nestedChoiceKeys(
        key,
        (choice.options ?? []).filter(({ id }) => isOpen(id, index)),
        [],
      ),
    );
  const kept = nestedKeys((id, index) => picksOf(split[index]!.selection ?? undefined).includes(id));
  const drops = nestedKeys(() => true).filter((key) => !kept.includes(key));
  const reduced = split.reduce(
    (current, { key, selection }, index) =>
      reduceWithEntries(
        current,
        { type: 'choose', key, selection, ...(index === 0 && { drops, resets: action.resets }) },
        find,
      ),
    state,
  );
  const choices = restoredFollowUps(members, reduced.character.choices, former.choices);
  return { ...reduced, character: { ...reduced.character, choices } };
}

export function reduceChange(
  state: WorkflowDraftState,
  { action, members }: ChangeDraftAction,
  former: Made,
  find: FindEntry,
): WorkflowDraftState {
  const reduced =
    action.type === 'choose' && members
      ? reduceMembers(state, action, members, former, find)
      : reduceWithEntries(state, action, find);
  return { ...reduced, character: withReturnedAnswers(state.character, reduced.character, former, find) };
}
