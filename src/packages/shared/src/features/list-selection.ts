import {
  type CharacterDraft,
  type Choice,
  type ChoiceOption,
  type ChoiceSelection,
  countRange,
  numberedPicks,
  pickWithin,
  type SheetRest,
  splitPickKey,
  type StepOptions,
  sum,
  type TracedEntry,
} from '@lorewyrm/plugin-api';

import { choicesOfPick, droppedChoiceKeys, nestedChoiceKeys } from '../workflows/nested-choice-keys';
import {
  amountOf,
  type ChosenList,
  type PickDefinition,
  type PickMember,
  sharedOccasions,
  sharersOf,
} from './chosen-lists';
import type { OfferedChoice } from './offered-choices';
import { comparable, countOf, leftOf, missingAnswer, picksOf } from './pick-counts';
import { type PickPlace, placeOfPick } from './repeated-picks';

type Choices = CharacterDraft['choices'];

export type SelectionChange = { key: string; selection: ChoiceSelection | null };

export { picksOf };

export function joinedPicks(members: readonly PickMember[], choices: Choices): string[] {
  return members.flatMap(({ key }) => picksOf(choices[key]));
}

export function selectionOfPicks(choice: PickDefinition, picks: readonly string[]): ChoiceSelection {
  return choice.options ? { options: [...picks] } : { entries: [...picks] };
}

const ownerOf = (key: string) => key.slice(0, key.lastIndexOf('#'));

// Labels of other entries are left out, the sum of sources names those entries.
function joinedLabel(members: readonly PickMember[]): PickDefinition['label'] {
  const [first] = members;
  const labels = members.flatMap(({ key, choice }) =>
    choice.label && ownerOf(key) === ownerOf(first!.key) ? [choice.label] : [],
  );
  const distinct = labels.filter(({ en }, index) => labels.findIndex((label) => label.en === en) === index);
  return distinct.length < 2
    ? first!.choice.label
    : {
        en: distinct.map(({ en }) => en).join(', '),
        de: distinct.map(({ en, de }) => de ?? en).join(', '),
      };
}

export function joinedPick(members: readonly PickMember[]): PickDefinition {
  const [first, ...others] = members.map(({ choice }) => choice);
  if (others.length === 0) {
    return first!;
  }
  const ranges = members.map(({ choice }) => countRange(choice.count));
  return {
    ...first!,
    label: joinedLabel(members),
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
  let unplaced = picked;
  const places = members.map(({ key, choice }) => {
    const before = picksOf(current[key]);
    const picks = leftOf(before, leftOf(before, unplaced));
    unplaced = leftOf(unplaced, picks);
    return { key, choice, ...countRange(choice.count), picks };
  });
  for (const id of unplaced) {
    const hasRoom = (place: (typeof places)[number]) => place.picks.length < place.max;
    const place =
      places.find(
        (candidate) => hasRoom(candidate) && countOf(picksOf(former[candidate.key]), id) > countOf(candidate.picks, id),
      ) ??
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

export type Choose = {
  type: 'choose';
  key: string;
  selection: ChoiceSelection | null;
  values?: Record<string, number | null>;
  drops?: readonly string[];
  resets?: readonly string[];
  // The place of the pick that goes, counted over all lists of the field.
  removed?: { index: number; choice: PickDefinition };
  // Of every choice, they name the choices that the plugin makes up for a pick.
  states?: StepOptions['states'];
};

export function splitChoose(
  action: Choose,
  members: readonly PickMember[],
  before: Choices,
  former: Choices,
): Choose[] {
  const removed =
    action.removed &&
    placeOfPick(
      members.map(({ key }) => key),
      before,
      action.removed.index,
    );
  const current = removed ? withoutPick(before, removed) : before;
  const split = splitPicks(members, current, former, picksOf(action.selection ?? undefined));
  const kept = members.flatMap(({ key, choice }, index) =>
    nestedChoiceKeys(key, choice.options ?? [], picksOf(split[index]!.selection ?? undefined)),
  );
  const drops = members
    .flatMap(({ key, choice }) => droppedChoiceKeys(key, choice.options ?? [], picksOf(before[key]), []))
    .filter((key) => !kept.includes(key));
  return split.map(({ key, selection }, index) => ({
    type: 'choose',
    key,
    selection,
    ...(index === 0 && { drops, resets: action.resets }),
  }));
}

// The pick stands at the last place of its option, see withPickLast.
function withoutPick(choices: Choices, { key, id }: PickPlace): Choices {
  const without = (ids: readonly string[]) => ids.filter((_, index) => index !== ids.lastIndexOf(id));
  const { options, entries, ...selection } = choices[key]!;
  return {
    ...choices,
    [key]: {
      ...selection,
      ...(options && { options: without(options) }),
      ...(entries && { entries: without(entries) }),
    },
  };
}

function ownedKeys(entryId: string, keys: readonly string[]): string[] {
  return keys.filter((key) => key.startsWith(`${entryId}#`));
}

type Grants = ChoiceOption['grants'];

const grantedEntries = (grants: Grants) =>
  (grants ?? []).flatMap((grant) => (grant.type === 'entry' ? [grant.entry] : []));

const currentId = ({ id, entry }: TracedEntry) => entry?.id ?? id;

function optionOf(choice: Choice | undefined, pick: string): ChoiceOption | undefined {
  return choice?.type === 'pick' ? choice.options?.find(({ id }) => id === pick) : undefined;
}

function entriesOfPick(choice: Choice | undefined, pick: string, traced: readonly TracedEntry[]): string[] {
  const option = optionOf(choice, pick);
  const pending = option ? grantedEntries(option.grants) : [pick];
  const found = new Set<string>();
  for (let id = pending.shift(); id; id = pending.shift()) {
    const granted = traced.find((one) => one.id === id);
    const entryId = granted ? currentId(granted) : id;
    if (!found.has(entryId)) {
      found.add(entryId);
      pending.push(...grantedEntries(granted?.grants));
    }
  }
  return [...found];
}

export type Made = { choices: Choices; traced: readonly TracedEntry[] };

export type FollowUp = { open: OfferedChoice; opener: OfferedChoice; pick: string };

export function followUpsOf(
  members: readonly PickMember[],
  offered: readonly OfferedChoice[],
  draft: Made,
  former: Made,
  seen: Set<string> = new Set(members.map(({ key }) => key)),
): FollowUp[] {
  const keys = offered.map(({ key }) => key);
  const formerPicks = joinedPicks(members, former.choices);
  const formerEntries = new Set(former.traced.map(currentId));
  const found: FollowUp[] = [];
  const openedKeys = ({ key, choice }: OfferedChoice, id: string, pick: number) => {
    const option = optionOf(choice, id);
    const nested = option ? choicesOfPick(key, option, pick).map((one) => one.key) : [];
    const number = pickWithin(splitPickKey(key).pick, pick);
    const isOfPick = (candidate: string) => splitPickKey(candidate).pick === number;
    // The entry of a further pick is known, only the choices with its number are new
    const entries = entriesOfPick(choice, id, draft.traced).filter((one) => pick > 1 || !formerEntries.has(one));
    return [...nested, ...entries.flatMap((one) => ownedKeys(one, keys).filter((own) => pick === 1 || isOfPick(own)))];
  };
  const open = (opener: OfferedChoice, before: readonly string[]) => {
    let known = before;
    const added = numberedPicks(picksOf(draft.choices[opener.key])).filter(({ id }) => {
      const isKnown = known.includes(id);
      known = leftOf(known, [id]);
      return !isKnown;
    });
    for (const { id: pick, pick: number } of added) {
      for (const key of openedKeys(opener, pick, number)) {
        const next = offered.find((candidate) => candidate.key === key);
        if (next && !seen.has(key)) {
          seen.add(key);
          found.push({ open: next, opener, pick });
          open(next, picksOf(former.choices[key]));
        }
      }
    }
  };
  for (const member of members) {
    open(member, formerPicks);
  }
  return found;
}

export type ShownList = { list: ChosenList; members: readonly PickMember[]; followUps: readonly FollowUp[] };

export function shownLists(
  lists: readonly ChosenList[],
  offered: readonly OfferedChoice[],
  draft: Made,
  former: Made,
): ShownList[] {
  const shown = lists.flatMap((list) => {
    const members = list.changing.flatMap((member): PickMember[] => {
      const found = offered.find(({ key }) => key === member.key);
      return found?.choice.type === 'pick' ? [{ ...found, choice: found.choice }] : [];
    });
    return members.length > 0 ? [{ list, members }] : [];
  });
  const seen = new Set(shown.flatMap(({ members }) => members.map(({ key }) => key)));
  return shown.map((one) => ({ ...one, followUps: followUpsOf(one.members, offered, draft, former, seen) }));
}

export type NewPicksBudget = { max: number; left: number; sharers: readonly ShownList[] };

// Counted per field: an entry that moves to another field is a new pick there.
function countNewPicks({ members }: ShownList, choices: Choices, former: Choices): number {
  return leftOf(joinedPicks(members, choices), joinedPicks(members, former)).length;
}

export function newPicksBudget(
  shown: readonly ShownList[],
  one: ShownList,
  rest: SheetRest | null,
  { choices, former }: { choices: Choices; former: Choices },
): NewPicksBudget | null {
  const lists = sharersOf(
    shown.map(({ list }) => list),
    one.list,
  );
  const max = amountOf({ occasions: sharedOccasions(lists) }, rest);
  if (max === null) {
    return null;
  }
  const sharers = shown.filter(({ list }) => lists.includes(list));
  const others = sharers.filter(({ list }) => list.id !== one.list.id);
  const taken = sum(others.map((other) => countNewPicks(other, choices, former)));
  return { max, left: Math.max(0, max - taken), sharers };
}

// Only for what is picked again, an answer that the player cleared stays away.
export function restoredFollowUps(
  members: readonly PickMember[],
  before: Choices,
  choices: Choices,
  former: Choices,
): Choices {
  const picksBefore = joinedPicks(members, before);
  const formerPicks = joinedPicks(members, former);
  const next = { ...choices };
  for (const { key, choice } of members) {
    const isAgain = (id: string) => countOf(formerPicks, id) > countOf(picksBefore, id);
    const again = numberedPicks(picksOf(choices[key])).filter(({ id, pick }) => {
      const isNew = countOf(picksBefore, id) === 0 || pick > countOf(picksOf(before[key]), id);
      return isNew && isAgain(id);
    });
    const nestedKeys = again.flatMap(({ id, pick }) => {
      const option = optionOf(choice, id);
      return option ? choicesOfPick(key, option, pick).map((open) => open.key) : [];
    });
    for (const nested of nestedKeys) {
      const answer = next[nested] ?? missingAnswer(former, next, nested);
      if (answer) {
        next[nested] = answer;
      }
    }
  }
  return next;
}

export function answersOfReturned(before: Made, after: Made, former: Made): Choices {
  const present = new Set(before.traced.map(currentId));
  const known = new Set(former.traced.map(currentId));
  const returned = after.traced.map(currentId).filter((id) => known.has(id) && !present.has(id));
  const isOfFirst = (key: string) => splitPickKey(key).pick === 1;
  const keys = returned.flatMap((id) => ownedKeys(id, Object.keys(former.choices)).filter(isOfFirst));
  const answers = Object.fromEntries(
    keys.filter((key) => !after.choices[key]).map((key) => [key, former.choices[key]!]),
  );
  const openKeys = ({ traced }: Made) => traced.flatMap(({ choices }) => choices.map(({ key }) => key));
  const wereOpen = new Set(openKeys(before));
  for (const key of openKeys(after).filter((one) => !isOfFirst(one) && !wereOpen.has(one) && !after.choices[one])) {
    const answer = missingAnswer(former.choices, { ...after.choices, ...answers }, key);
    if (answer) {
      answers[key] = answer;
    }
  }
  return answers;
}

export function changesBetween(
  former: Choices,
  edited: Choices,
  memberKeys: readonly string[],
  offeredKeys: ReadonlySet<string>,
): SelectionChange[] {
  const isSame = (key: string, selection: ChoiceSelection | undefined) =>
    comparable(selection) === comparable(former[key]);
  return [...new Set([...Object.keys(former), ...Object.keys(edited)])].flatMap((key) => {
    const isMember = memberKeys.includes(key);
    if (!isMember && isSame(key, edited[key])) {
      return [];
    }
    const selection = offeredKeys.has(key) ? (edited[key] ?? (isMember ? {} : null)) : null;
    return isSame(key, selection ?? undefined) ? [] : [{ key, selection }];
  });
}

export function reversedChanges(
  former: Choices,
  changes: readonly SelectionChange[],
  { before, after }: { before: Choices; after: Choices },
): SelectionChange[] {
  const removed = Object.keys(former).filter(
    (key) => before[key] && !after[key] && !changes.some((change) => change.key === key),
  );
  return [...changes.map(({ key }) => key), ...removed].map((key) => ({ key, selection: former[key] ?? null }));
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
