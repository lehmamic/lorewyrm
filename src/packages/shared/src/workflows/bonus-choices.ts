import type { CharacterDraft, Choice, Entry, FindEntry, OpenChoice, WorkflowStep } from '@lorewyrm/plugin-api';

import { joinedByList, type PickMember } from '../features/chosen-lists';
import { joinedPick } from '../features/list-selection';
import { openChoices } from '../rule-engine/character-entries';
import { packFind } from '../rule-engine/pack-find';

type AssignChoice = Extract<Choice, { type: 'assign' }>;

export type BonusChoice = { key: string; choice: AssignChoice };

export function isBonus(choice: Choice): choice is AssignChoice {
  return choice.type === 'assign' && choice.mode !== 'set';
}

// The values a choice writes as the base of a score, such as scores handed out, bought or rolled.
export function baseTargets(choice: Choice): readonly string[] | null {
  switch (choice.type) {
    case 'budget':
      return choice.items.map(({ target }) => target);
    case 'roll':
      return choice.targets;
    case 'assign':
      return choice.mode === 'set' ? choice.targets : null;
    case 'pick':
    case 'table':
      return null;
  }
}

export function bonusesByBase(
  choices: readonly OpenChoice[],
  hasTiles: (targets: readonly string[]) => boolean,
): ReadonlyMap<string, BonusChoice[]> {
  const bonuses = choices.flatMap(({ key, choice }) => (isBonus(choice) ? [{ key, choice }] : []));
  const claimed = new Set<string>();
  return new Map(
    choices.flatMap(({ key, choice }) => {
      const targets = baseTargets(choice);
      if (!targets || !hasTiles(targets)) {
        return [];
      }
      const own = bonuses.filter(
        (bonus) => !claimed.has(bonus.key) && bonus.choice.targets.every((target) => targets.includes(target)),
      );
      own.forEach((bonus) => claimed.add(bonus.key));
      return [[key, own] as const];
    }),
  );
}

// A choice as a step shows it, with the bonuses that stand on its tiles.
export type ShownChoice = OpenChoice & {
  bonuses?: readonly BonusChoice[];
  members?: readonly PickMember[];
};

export function withJoinedLists(choices: readonly ShownChoice[], step: WorkflowStep): ShownChoice[] {
  return joinedByList(choices).map((group) => {
    const [first] = group;
    const members = group.flatMap(({ key, choice }) => (choice.type === 'pick' ? [{ key, choice, step }] : []));
    return members.length > 1 ? { key: first!.key, choice: joinedPick(members), members } : first!;
  });
}

export function withBonuses(
  choices: readonly OpenChoice[],
  hasTiles: (targets: readonly string[]) => boolean,
): ShownChoice[] {
  const byBase = bonusesByBase(choices, hasTiles);
  const onTiles = new Set([...byBase.values()].flat().map(({ key }) => key));
  return choices
    .filter(({ key }) => !onTiles.has(key))
    .map((open) => {
      const bonuses = byBase.get(open.key);
      return bonuses?.length ? { ...open, bonuses } : open;
    });
}

export function askedChoices(choices: readonly ShownChoice[]): OpenChoice[] {
  return choices.flatMap((open) => [...(open.members ?? [open]), ...(open.bonuses ?? [])]);
}

export function offersBonus(
  entry: Entry,
  character: CharacterDraft,
  targets: readonly string[],
  find: FindEntry,
): boolean {
  const picked = { ...character, entries: [{ id: entry.id }] };
  // An offered entry has no level of its own yet
  const findOffered = packFind((id) => (id === entry.id ? entry : find(id)), {});
  return openChoices(picked, findOffered).some(
    ({ choice }) => isBonus(choice) && choice.targets.every((target) => targets.includes(target)),
  );
}
