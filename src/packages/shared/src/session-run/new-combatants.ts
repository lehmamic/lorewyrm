import type { Fighter } from './fight-order';

type EncounterParts = {
  readonly combatants: readonly { readonly id: string; readonly quantity: number }[];
  readonly party: readonly { readonly characterId: string; readonly takesPart: boolean }[];
};

export function hasNewCombatants(
  { combatants, party }: EncounterParts,
  fighters: readonly Fighter[],
  npcCharacterIds: ReadonlySet<string>,
): boolean {
  const countOf = (combatantId: string) => fighters.filter((fighter) => fighter.combatantId === combatantId).length;
  const isMissing = (characterId: string) => !fighters.some((fighter) => fighter.characterId === characterId);

  return (
    combatants.some(({ id, quantity }) => countOf(id) < quantity) ||
    party.some(({ characterId, takesPart }) => takesPart && !npcCharacterIds.has(characterId) && isMissing(characterId))
  );
}
