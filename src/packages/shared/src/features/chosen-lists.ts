import {
  changesOf,
  type CharacterDraft,
  type Choice,
  type ChoiceOption,
  chosenOptions,
  countRange,
  type FindEntry,
  type LocalizedText,
  type OpenChoice,
  type SheetRest,
} from '@lorewyrm/plugin-api';

import type { OfferedChoice } from './offered-choices';

export type PickDefinition = Extract<Choice, { type: 'pick' }>;

export type PickMember = OfferedChoice & { choice: PickDefinition };

export type Occasion = { rest: SheetRest; count: number | null; feature: string | null };

export type ChosenList = {
  id: string;
  // The name the plugin gives. Lists with other offers can have the same one.
  list: string | null;
  featureId: string | null;
  members: readonly OfferedChoice[];
  changing: readonly PickMember[];
  // All members are required picks without an answer. Such a list has no occasion and no limit.
  isGap: boolean;
  occasions: readonly Occasion[];
};

export function ownerOfKey(key: string): string | null {
  const owner = key.slice(0, key.lastIndexOf('#'));
  return owner.includes(':') ? owner : null;
}

function openingOptions(choice: Choice, id: string): ChoiceOption[] {
  return choice.type === 'pick'
    ? (choice.options ?? []).filter((option) =>
        (option.grants ?? []).some((grant) => grant.type === 'choice' && grant.choice.id === id),
      )
    : [];
}

// The choice and its option that grant this one. Of several the picked one.
export function openerOf<TOpen extends OpenChoice>(
  open: OpenChoice,
  offered: readonly TOpen[],
  selections: CharacterDraft['choices'],
): { opener: TOpen; optionId: string } | null {
  const owner = ownerOfKey(open.key);
  const openers = offered
    .filter(({ key }) => key !== open.key && ownerOfKey(key) === owner)
    .flatMap((opener) =>
      openingOptions(opener.choice, open.choice.id).map((option) => ({ opener, optionId: option.id })),
    );
  const isPicked = ({ opener, optionId }: (typeof openers)[number]) =>
    selections[opener.key]?.options?.includes(optionId) === true;
  return openers.find(isPicked) ?? openers[0] ?? null;
}

export function featureOf(
  open: OfferedChoice,
  offered: readonly OfferedChoice[],
  selections: CharacterDraft['choices'],
  find: FindEntry,
): string | null {
  if (open.choice.feature) {
    return find(open.choice.feature)?.id ?? open.choice.feature;
  }
  const opened = openerOf(open, offered, selections);
  return opened ? featureOf(opened.opener, offered, selections, find) : ownerOfKey(open.key);
}

export type ChoiceSource = { entryId: string; option: LocalizedText | null };

export function sourceOf(
  open: OfferedChoice,
  offered: readonly OfferedChoice[],
  selections: CharacterDraft['choices'],
): ChoiceSource | null {
  const entryId = ownerOfKey(open.key);
  const opened = openerOf(open, offered, selections);
  const option =
    opened && openingOptions(opened.opener.choice, open.choice.id).find(({ id }) => id === opened.optionId);
  return entryId === null ? null : { entryId, option: option?.label ?? null };
}

function isMissing(open: OfferedChoice, character: CharacterDraft): open is PickMember {
  const selection = character.choices[open.key];
  return (
    open.choice.type === 'pick' &&
    !open.choice.optional &&
    countRange(open.choice.count).min > 0 &&
    !selection?.options?.length &&
    !selection?.entries?.length
  );
}

function isAtRest(open: OfferedChoice, character: CharacterDraft, rests: readonly SheetRest[]): open is PickMember {
  return (
    open.choice.type === 'pick' &&
    character.choices[open.key] !== undefined &&
    changesOf(open.choice).some(({ at }) => rests.some(({ id }) => id === at))
  );
}

function occasionsOf(members: readonly PickMember[], rests: readonly SheetRest[]): Occasion[] {
  const changes = members.flatMap(({ choice }) => changesOf(choice));
  return rests.flatMap((rest) => {
    const atRest = changes.filter(({ at }) => at === rest.id);
    const largest = Math.max(...atRest.map(({ count = Infinity }) => count));
    const change = atRest.find(({ count = Infinity }) => count === largest);
    return change ? [{ rest, count: change.count ?? null, feature: change.feature ?? null }] : [];
  });
}

function offerOf({ options, from }: PickDefinition): string {
  const sorted = (items: readonly string[] | undefined) => (items ? [...items].sort() : null);
  const { types, tags, anyTags, ids, exceptIds } = from ?? {};
  return JSON.stringify([
    sorted(options?.map(({ id }) => id)),
    from ? [types, tags, anyTags, ids, exceptIds].map(sorted) : null,
  ]);
}

function listIds(offered: readonly OpenChoice[]): string[] {
  const idOfOffer = new Map<string, string>();
  const used = new Set<string>();
  return offered.map(({ key, choice }) => {
    if (choice.type !== 'pick' || !choice.list) {
      return key;
    }
    const name = `list:${choice.list}`;
    const offer = `${name} ${offerOf(choice)}`;
    const id = idOfOffer.get(offer) ?? (used.has(name) ? `${name}:${key}` : name);
    used.add(name);
    idOfOffer.set(offer, id);
    return id;
  });
}

export function joinedByList<T extends OpenChoice>(choices: readonly T[]): T[][] {
  const grouped = new Map<string, T[]>();
  const ids = listIds(choices);
  for (const [index, open] of choices.entries()) {
    const id = ids[index]!;
    grouped.set(id, [...(grouped.get(id) ?? []), open]);
  }
  return [...grouped.values()];
}

export function chosenLists(
  offered: readonly OfferedChoice[],
  character: CharacterDraft,
  rests: readonly SheetRest[],
  find: FindEntry,
): ChosenList[] {
  const grouped = new Map<string, OfferedChoice[]>();
  const ids = listIds(offered);
  for (const [index, open] of offered.entries()) {
    const id = ids[index]!;
    grouped.set(id, [...(grouped.get(id) ?? []), open]);
  }
  return [...grouped].flatMap(([id, members]) => {
    const { choice } = members[0]!;
    const shared = {
      list: (choice.type === 'pick' && choice.list) || null,
      featureId: featureOf(members[0]!, offered, character.choices, find),
    };
    const gaps = members.filter((open) => isMissing(open, character));
    const made = members.filter((open) => !isMissing(open, character));
    const atRest = made.filter((open) => isAtRest(open, character, rests));
    const list: ChosenList = {
      id,
      ...shared,
      members: made,
      changing: atRest,
      isGap: false,
      occasions: occasionsOf(atRest, rests),
    };
    const gap: ChosenList = {
      id: made.length > 0 ? `${id}:gap` : id,
      ...shared,
      members: gaps,
      changing: gaps,
      isGap: true,
      occasions: [],
    };
    return [list, gap].filter((one) => one.members.length > 0);
  });
}

export function listLabel({ members }: ChosenList): LocalizedText {
  const { label, id } = members[0]!.choice;
  return label ?? { en: id };
}

export function listsOfFeature(lists: readonly ChosenList[], list: ChosenList): ChosenList[] {
  // A gap is filled for good, so it never shares a dialog with a change that can be undone.
  return list.featureId
    ? lists.filter(({ featureId, isGap }) => featureId === list.featureId && isGap === list.isGap)
    : [list];
}

function sharesWith(one: ChosenList, other: ChosenList): boolean {
  return one.list !== null && one.list === other.list && !one.isGap && !other.isGap;
}

// The lists that share the amount of a rest with this one, itself included.
export function sharersOf(lists: readonly ChosenList[], list: ChosenList): ChosenList[] {
  return lists.filter((other) => other.id === list.id || sharesWith(other, list));
}

export function withSharers(lists: readonly ChosenList[], changeable: readonly ChosenList[]): readonly ChosenList[] {
  const added = changeable.filter(
    (candidate) => !lists.some(({ id }) => id === candidate.id) && lists.some((list) => sharesWith(list, candidate)),
  );
  return added.length > 0 ? [...lists, ...added] : lists;
}

export function sharedOccasions(sharers: readonly ChosenList[]): Occasion[] {
  const rests = new Map(sharers.flatMap(({ occasions }) => occasions.map(({ rest }) => [rest.id, rest])));
  return occasionsOf(
    sharers.flatMap(({ changing }) => changing),
    [...rests.values()],
  );
}

export type OfferedRow = { id: string; lists: ChosenList[] };

// A row can get another id when a choice of its list comes or goes, so the names of its lists are settled too.
export function settledBy({ id, lists }: OfferedRow): string[] {
  return [id, ...lists.flatMap(({ list }) => list ?? [])];
}

export function offeredRows(lists: readonly ChosenList[], settled: readonly string[] = []): OfferedRow[] {
  const rows: OfferedRow[] = [];
  for (const list of lists.filter((one) => one.list === null || !settled.includes(one.list))) {
    const id = list.featureId ?? list.id;
    const row = rows.find((one) => sharersOf(one.lists, list).length > 0) ?? rows.find((one) => one.id === id);
    if (row) {
      row.lists.push(list);
    } else {
      rows.push({ id, lists: [list] });
    }
  }
  return rows.filter(({ id }) => !settled.includes(id));
}

export function changesAt({ occasions }: ChosenList, restId: string): boolean {
  return occasions.some(({ rest }) => rest.id === restId);
}

export function listAtRest(list: ChosenList, rest: SheetRest): ChosenList {
  const changing = list.changing.filter(({ choice }) => changesOf(choice).some(({ at }) => at === rest.id));
  return { ...list, changing, occasions: occasionsOf(changing, [rest]) };
}

export function amountOf({ occasions }: Pick<ChosenList, 'occasions'>, rest: SheetRest | null): number | null {
  const counts = occasions.filter((occasion) => !rest || occasion.rest.id === rest.id).map(({ count }) => count);
  return counts.length === 0 || counts.includes(null) ? null : Math.max(...(counts as number[]));
}

export function readableMembers(
  { members }: ChosenList,
  isLocked: (entryId: string) => boolean,
): readonly OfferedChoice[] {
  return members.filter(({ key }) => {
    const owner = ownerOfKey(key);
    return !owner || !isLocked(owner);
  });
}

export type ChosenEntry = { id: string; key: string };

export function chosenPicks(
  { members }: Pick<ChosenList, 'members'>,
  choices: CharacterDraft['choices'],
): { options: ChoiceOption[]; entries: ChosenEntry[] } {
  return {
    options: members.flatMap(({ key, choice }) => chosenOptions(choice, choices[key])),
    entries: members.flatMap(({ key }) => (choices[key]?.entries ?? []).map((id) => ({ id, key }))),
  };
}
