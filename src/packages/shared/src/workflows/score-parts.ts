import {
  type CharacterDraft,
  type FindEntry,
  type OpenChoice,
  type PluginPack,
  sum,
  traceEntries,
} from '@lorewyrm/plugin-api';

import { assignAction } from './assign-numbers';
import { type BonusChoice, isBonus } from './bonus-choices';
import { boughtValue } from './budget';
import type { WorkflowDraftAction } from './workflow-draft';

const amountOn = (character: CharacterDraft, key: string, target: string) =>
  character.choices[key]?.assign?.[target] ?? 0;

// The number the base choice gives a target, without any bonus.
export function baseScore({ key, choice }: OpenChoice, character: CharacterDraft, target: string): number | undefined {
  if (choice.type === 'budget') {
    const item = choice.items.find((candidate) => candidate.target === target);
    return item && boughtValue(item, character.values);
  }
  return character.choices[key]?.assign?.[target];
}

// The choices that add to the target, those on the tiles last.
export function gainsOn(
  target: string,
  character: CharacterDraft,
  onTiles: readonly BonusChoice[],
  find: FindEntry,
): { key: string; amount: number }[] {
  const tileKeys = onTiles.map(({ key }) => key);
  const others = traceEntries(character, find).flatMap(({ entry, choices }) =>
    entry ? choices.flatMap(({ key, choice }) => (isBonus(choice) && !tileKeys.includes(key) ? [key] : [])) : [],
  );
  return [...others, ...tileKeys].flatMap((key) => {
    const amount = amountOn(character, key, target);
    return amount === 0 ? [] : [{ key, amount }];
  });
}

type ScoreContext = {
  character: CharacterDraft;
  pack: PluginPack;
  bonuses: readonly BonusChoice[];
};

// Whether the bonuses on the tiles keep a target within its maximum. A later choice may lift it further, only the plugin knows.
export function staysWithin(
  { character, pack, bonuses }: ScoreContext,
  target: string,
  base: number | undefined,
  { key, amount }: { key: string; amount: number },
): boolean {
  const max = pack.values?.[target]?.max;
  const others = bonuses.filter((bonus) => bonus.key !== key).map((bonus) => amountOn(character, bonus.key, target));
  return max === undefined || (base ?? 0) + sum(others) + amount <= max;
}

// A bonus on the tiles that a raised base would push past the maximum is taken back.
export function takenBack(
  action: WorkflowDraftAction,
  baseChoice: OpenChoice,
  context: ScoreContext,
): WorkflowDraftAction[] {
  if (action.type !== 'choose' || action.key !== baseChoice.key) {
    return [];
  }
  const written = action.values ?? action.selection?.assign ?? {};
  let { character } = context;
  return context.bonuses.flatMap(({ key }) => {
    const assign = character.choices[key]?.assign ?? {};
    const kept = Object.fromEntries(
      Object.entries(assign).filter(([target, amount]) => {
        const next = written[target] ?? undefined;
        const former = baseScore(baseChoice, context.character, target);
        const isRaised = next !== undefined && (former === undefined || next > former);
        return !isRaised || staysWithin({ ...context, character }, target, next, { key, amount });
      }),
    );
    if (Object.keys(kept).length === Object.keys(assign).length) {
      return [];
    }
    character = { ...character, choices: { ...character.choices, [key]: { assign: kept } } };
    return [assignAction(key, kept)];
  });
}
