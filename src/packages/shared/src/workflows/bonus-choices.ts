import {
  type CharacterDraft,
  type Choice,
  type Entry,
  type FindEntry,
  type OpenChoice,
  openChoices,
} from '@lorewyrm/plugin-api';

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

// Which bonuses of a step are handed out on the tiles of which base choice.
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

// Whether picking the entry would open a bonus on the targets at the level of the character.
export function offersBonus(
  entry: Entry,
  character: CharacterDraft,
  targets: readonly string[],
  find: FindEntry,
): boolean {
  const picked = { ...character, entries: [{ id: entry.id }] };
  return openChoices(picked, (id) => (id === entry.id ? entry : find(id))).some(
    ({ choice }) => isBonus(choice) && choice.targets.every((target) => targets.includes(target)),
  );
}
