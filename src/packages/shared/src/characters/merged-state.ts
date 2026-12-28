import type { CharacterDraft, ChoiceState } from '@lorewyrm/plugin-api';

import type { PickMember } from '../features/chosen-lists';
import { joinedPicks } from '../features/list-selection';
import type { Offered } from './use-changeable-choices';

export function mergedState(
  members: readonly PickMember[],
  states: Offered['states'],
  choices: CharacterDraft['choices'],
): ChoiceState | undefined {
  const found = members.flatMap(({ key }) => states[key] ?? []);
  if (found.length === 0) {
    return undefined;
  }
  const picked = joinedPicks(members, choices);
  // For a pick only the list that holds it knows another source, a sibling list would report the pick itself.
  const owned = members.flatMap((member) => {
    const holds = joinedPicks([member], choices);
    return states[member.key]?.owned?.filter(({ id }) => !picked.includes(id) || holds.includes(id)) ?? [];
  });
  return {
    description: found.find(({ description }) => description !== undefined)?.description,
    options: Object.assign({}, ...found.map(({ options }) => options)) as ChoiceState['options'],
    limits: found.flatMap(({ limits }) => limits ?? []),
    // A suggestion for one list of several says nothing about the others.
    ...(members.length === 1 && { suggestion: found[0]!.suggestion }),
    ...(found.some((state) => state.owned) && {
      owned: owned.filter(({ id }, index) => owned.findIndex((other) => other.id === id) === index),
    }),
  };
}
