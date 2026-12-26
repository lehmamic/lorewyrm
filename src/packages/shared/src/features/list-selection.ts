import { type CharacterDraft, choiceKey, type ChoiceSelection, countRange, sum } from '@lorewyrm/plugin-api';

import { nestedChoiceKeys } from '../workflows/nested-choice-keys';
import type { PickDefinition, PickMember } from './chosen-lists';
import type { OfferedChoice } from './offered-choices';

type Choices = CharacterDraft['choices'];

export type SelectionChange = { key: string; selection: ChoiceSelection | null };

export function picksOf(selection: ChoiceSelection | undefined): string[] {
  return selection?.options ?? selection?.entries ?? [];
}

export function joinedPicks(members: readonly PickMember[], choices: Choices): string[] {
  return members.flatMap(({ key }) => picksOf(choices[key]));
}

export function selectionOfPicks(choice: PickDefinition, picks: readonly string[]): ChoiceSelection {
  return choice.options ? { options: [...picks] } : { entries: [...picks] };
}

export function joinedPick(members: readonly PickMember[]): PickDefinition {
  const [first, ...others] = members.map(({ choice }) => choice);
  if (others.length === 0) {
    return first!;
  }
  const ranges = members.map(({ choice }) => countRange(choice.count));
  return {
    ...first!,
    optional: members.every(({ choice }) => choice.optional),
    count: { min: sum(ranges.map(({ min }) => min)), max: sum(ranges.map(({ max }) => max)) },
  };
}

export function splitPicks(
  members: readonly PickMember[],
  current: Choices,
  former: Choices,
  picked: readonly string[],
): SelectionChange[] {
  const places = members.map(({ key, choice }) => ({
    key,
    choice,
    ...countRange(choice.count),
    picks: picksOf(current[key]).filter((id) => picked.includes(id)),
  }));
  const isPlaced = (id: string) => places.some(({ picks }) => picks.includes(id));
  for (const id of picked.filter((candidate) => !isPlaced(candidate))) {
    const hasRoom = (place: (typeof places)[number]) => place.picks.length < place.max;
    const place =
      places.find((candidate) => hasRoom(candidate) && picksOf(former[candidate.key]).includes(id)) ??
      places.find((candidate) => candidate.picks.length < candidate.min) ??
      places.find(hasRoom) ??
      places.at(-1)!;
    place.picks.push(id);
  }
  return places.map(({ key, choice, picks }) => ({
    key,
    selection: picks.length === 0 ? null : selectionOfPicks(choice, picks),
  }));
}

function ownedKeys(entryId: string, keys: readonly string[]): string[] {
  return keys.filter((key) => key.startsWith(`${entryId}#`));
}

function openedKeys(open: OfferedChoice, pick: string, keys: readonly string[]): string[] {
  const { choice, key } = open;
  const option = choice.type === 'pick' ? choice.options?.find(({ id }) => id === pick) : undefined;
  const owner = key.slice(0, key.lastIndexOf('#'));
  const nested = (option?.grants ?? []).flatMap((grant) =>
    grant.type === 'choice' ? [choiceKey(owner, grant.choice.id)] : [],
  );
  return option ? nested : ownedKeys(pick, keys);
}

export type FollowUp = { open: OfferedChoice; opener: OfferedChoice; pick: string };

export function followUpsOf(
  members: readonly PickMember[],
  offered: readonly OfferedChoice[],
  choices: Choices,
  former: Choices,
): FollowUp[] {
  const keys = offered.map(({ key }) => key);
  const formerPicks = joinedPicks(members, former);
  const seen = new Set(members.map(({ key }) => key));
  const found: FollowUp[] = [];
  const open = (opener: OfferedChoice, before: readonly string[]) => {
    for (const pick of picksOf(choices[opener.key]).filter((id) => !before.includes(id))) {
      for (const key of openedKeys(opener, pick, keys)) {
        const next = offered.find((candidate) => candidate.key === key);
        if (next && !seen.has(key)) {
          seen.add(key);
          found.push({ open: next, opener, pick });
          open(next, picksOf(former[key]));
        }
      }
    }
  };
  for (const member of members) {
    open(member, formerPicks);
  }
  return found;
}

export function restoredFollowUps(members: readonly PickMember[], choices: Choices, former: Choices): Choices {
  const next = { ...choices };
  const pending: string[] = members.flatMap(({ key, choice }) => {
    const before = joinedPicks(members, former);
    const again = picksOf(next[key]).filter((id) => before.includes(id));
    const options = (choice.options ?? []).filter(({ id }) => again.includes(id));
    return [...nestedChoiceKeys(key, options, []), ...again.flatMap((id) => ownedKeys(id, Object.keys(former)))];
  });
  for (let key = pending.shift(); key; key = pending.shift()) {
    const before = former[key];
    if (before && !next[key]) {
      next[key] = before;
      pending.push(...picksOf(before).flatMap((id) => ownedKeys(id, Object.keys(former))));
    }
  }
  return next;
}

function comparable(selection: ChoiceSelection | undefined): string {
  return JSON.stringify(
    selection && {
      ...selection,
      ...(selection.options && { options: [...selection.options].sort() }),
      ...(selection.entries && { entries: [...selection.entries].sort() }),
    },
  );
}

export function changesBetween(former: Choices, edited: Choices, memberKeys: readonly string[]): SelectionChange[] {
  return [...new Set([...Object.keys(former), ...Object.keys(edited)])].flatMap((key) => {
    const selection = edited[key] ?? (memberKeys.includes(key) ? {} : null);
    return comparable(selection ?? undefined) === comparable(former[key]) ? [] : [{ key, selection }];
  });
}

export function reversedChanges(former: Choices, changes: readonly SelectionChange[]): SelectionChange[] {
  return changes.map(({ key }) => ({ key, selection: former[key] ?? null }));
}

export function withChanges(choices: Choices, changes: readonly SelectionChange[]): Choices {
  const next = { ...choices };
  for (const { key, selection } of changes) {
    if (selection) {
      next[key] = selection;
    } else {
      delete next[key];
    }
  }
  return next;
}
