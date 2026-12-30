import { isDiceExpression, rollDice, type RollDie } from '../workflows/roll-dice';
import { type Fighter, type FightGroup, isHazard, turnOrder } from './fight-order';

const isPlayerCharacter = ({ characterId, combatantId }: Fighter) => characterId !== null && combatantId === null;

export function groupsToRoll(fighters: readonly Fighter[], withCharacters: boolean): FightGroup[] {
  // A hazard keeps the initiative the game master gave it
  const groups = turnOrder(fighters.filter((fighter) => !isHazard(fighter))).filter(
    (group) => withCharacters || !group.fighters.every((fighter) => isPlayerCharacter(fighter)),
  );
  const open = groups.filter(({ initiative }) => initiative === null);
  return open.length > 0 ? open : groups;
}

export function rollGroup({ fighters }: FightGroup, dice: string, roll?: RollDie): number {
  const own = fighters.find(({ initiativeDice }) => initiativeDice !== null)?.initiativeDice;
  if (own && isDiceExpression(own)) {
    return rollDice(own, roll);
  }
  return (
    rollDice(dice, roll) + (fighters.find(({ initiativeBonus }) => initiativeBonus !== null)?.initiativeBonus ?? 0)
  );
}

export function rollInitiative(
  fighters: readonly Fighter[],
  { dice, withCharacters }: { dice: string; withCharacters: boolean },
  roll?: RollDie,
): ReadonlyMap<string, number> {
  return new Map(groupsToRoll(fighters, withCharacters).map((group) => [group.key, rollGroup(group, dice, roll)]));
}
