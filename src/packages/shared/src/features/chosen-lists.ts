import {
  changesOf,
  type CharacterDraft,
  type Choice,
  type ChoiceOption,
  chosenOptions,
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
  featureId: string | null;
  members: readonly OfferedChoice[];
  changing: readonly PickMember[];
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

// The choice of the same entry whose option opened this one.
function openerOf(open: OfferedChoice, offered: readonly OfferedChoice[]): OfferedChoice | undefined {
  const owner = ownerOfKey(open.key);
  return offered.find(
    (other) =>
      other.key !== open.key &&
      ownerOfKey(other.key) === owner &&
      openingOptions(other.choice, open.choice.id).length > 0,
  );
}

export function featureOf(open: OfferedChoice, offered: readonly OfferedChoice[], find: FindEntry): string | null {
  if (open.choice.feature) {
    return find(open.choice.feature)?.id ?? open.choice.feature;
  }
  const opener = openerOf(open, offered);
  return opener ? featureOf(opener, offered, find) : ownerOfKey(open.key);
}

export type ChoiceSource = { entryId: string; option: LocalizedText | null };

// Where a choice comes from: its entry and the label of the option that opened it.
export function sourceOf(open: OfferedChoice, offered: readonly OfferedChoice[]): ChoiceSource | null {
  const entryId = ownerOfKey(open.key);
  const opener = openerOf(open, offered);
  const option = opener && openingOptions(opener.choice, open.choice.id)[0];
  return entryId === null ? null : { entryId, option: option?.label ?? null };
}

function isChanging(open: OfferedChoice, character: CharacterDraft, rests: readonly SheetRest[]): open is PickMember {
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

// The choices that offer one list, in the order they are asked.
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
  return [...grouped].map(([id, members]) => {
    const changing = members.filter((open) => isChanging(open, character, rests));
    return {
      id,
      featureId: featureOf(members[0]!, offered, find),
      members,
      changing,
      occasions: occasionsOf(changing, rests),
    };
  });
}

export function listLabel({ members }: ChosenList): LocalizedText {
  const { label, id } = members[0]!.choice;
  return label ?? { en: id };
}

export function listsOfFeature(lists: readonly ChosenList[], list: ChosenList): ChosenList[] {
  return list.featureId ? lists.filter(({ featureId }) => featureId === list.featureId) : [list];
}

export function changesAt({ occasions }: ChosenList, restId: string): boolean {
  return occasions.some(({ rest }) => rest.id === restId);
}

export function listAtRest(list: ChosenList, rest: SheetRest): ChosenList {
  const changing = list.changing.filter(({ choice }) => changesOf(choice).some(({ at }) => at === rest.id));
  return { ...list, changing, occasions: occasionsOf(changing, [rest]) };
}

export function amountOf({ occasions }: ChosenList, rest: SheetRest | null): number | null {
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

export function chosenPicks(
  { members }: Pick<ChosenList, 'members'>,
  choices: CharacterDraft['choices'],
): { options: ChoiceOption[]; entryIds: string[] } {
  return {
    options: members.flatMap(({ key, choice }) => chosenOptions(choice, choices[key])),
    entryIds: members.flatMap(({ key }) => choices[key]?.entries ?? []),
  };
}
