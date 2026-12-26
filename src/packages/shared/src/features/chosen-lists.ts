import {
  changesOf,
  type CharacterDraft,
  type Choice,
  type ChoiceOption,
  chosenOptions,
  type LocalizedText,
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

function opens(choice: Choice, id: string): boolean {
  return (
    choice.type === 'pick' &&
    (choice.options ?? []).some((option) =>
      (option.grants ?? []).some((grant) => grant.type === 'choice' && grant.choice.id === id),
    )
  );
}

function featureOf(open: OfferedChoice, offered: readonly OfferedChoice[]): string | null {
  if (open.choice.feature) {
    return open.choice.feature;
  }
  const owner = ownerOfKey(open.key);
  const opener = offered.find(
    (other) => other.key !== open.key && ownerOfKey(other.key) === owner && opens(other.choice, open.choice.id),
  );
  return opener ? featureOf(opener, offered) : owner;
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
    const change = changes.find(({ at }) => at === rest.id);
    return change ? [{ rest, count: change.count ?? null, feature: change.feature ?? null }] : [];
  });
}

export function chosenLists(
  offered: readonly OfferedChoice[],
  character: CharacterDraft,
  rests: readonly SheetRest[],
): ChosenList[] {
  const grouped = new Map<string, OfferedChoice[]>();
  for (const open of offered) {
    const list = open.choice.type === 'pick' ? open.choice.list : undefined;
    const id = list ? `list:${list}` : open.key;
    grouped.set(id, [...(grouped.get(id) ?? []), open]);
  }
  return [...grouped].map(([id, members]) => {
    const changing = members.filter((open) => isChanging(open, character, rests));
    return {
      id,
      featureId: featureOf(members[0]!, offered),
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

export function amountOf({ occasions }: ChosenList, rest: SheetRest | null): number | null {
  const counts = occasions.filter((occasion) => !rest || occasion.rest.id === rest.id).map(({ count }) => count);
  return counts.length === 0 || counts.includes(null) ? null : Math.max(...(counts as number[]));
}

export function chosenPicks(
  { members }: ChosenList,
  choices: CharacterDraft['choices'],
): { options: ChoiceOption[]; entryIds: string[] } {
  return {
    options: members.flatMap(({ key, choice }) => chosenOptions(choice, choices[key])),
    entryIds: members.flatMap(({ key }) => choices[key]?.entries ?? []),
  };
}
