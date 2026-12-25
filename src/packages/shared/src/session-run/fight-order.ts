export const FighterSide = {
  Party: 'PARTY' as FighterSide,
  Ally: 'ALLY' as FighterSide,
  Enemy: 'ENEMY' as FighterSide,
};
export type FighterSide = 'PARTY' | 'ALLY' | 'ENEMY';

export type FighterCondition = { entryId: string; level: number };

export type Fighter = {
  id: string;
  combatantId: string | null;
  characterId: string | null;
  avatarImageId: string | null;
  name: string;
  number: number;
  side: string;
  groupKey: string;
  initiative: number | null;
  initiativeBonus: number | null;
  initiativeDice: string | null;
  maximumHitPoints: number | null;
  damage: number;
  conditions: readonly FighterCondition[];
  isOut: boolean;
};

export type Fight = { round: number; activeFighterId: string | null; fighters: readonly Fighter[] };

export type FightGroup = { key: string; initiative: number | null; fighters: readonly Fighter[] };

export function isDown({ characterId, maximumHitPoints, damage }: Fighter): boolean {
  return characterId === null && maximumHitPoints !== null && damage >= maximumHitPoints;
}

const canAct = (fighter: Fighter) => !fighter.isOut && !isDown(fighter);

export function turnOrder(fighters: readonly Fighter[]): FightGroup[] {
  const groups = new Map<string, Fighter[]>();
  fighters.forEach((fighter) => groups.set(fighter.groupKey, [...(groups.get(fighter.groupKey) ?? []), fighter]));

  return [...groups]
    .map(([key, members]) => ({ key, initiative: members[0]!.initiative, fighters: members }))
    .sort(
      (left, right) =>
        (right.initiative ?? Number.NEGATIVE_INFINITY) - (left.initiative ?? Number.NEGATIVE_INFINITY) || 0,
    );
}

export function activeGroupKey({ fighters, activeFighterId }: Fight): string | null {
  return fighters.find(({ id }) => id === activeFighterId)?.groupKey ?? null;
}

export function nextTurn(fight: Fight): Fight {
  const groups = turnOrder(fight.fighters);
  const active = activeGroupKey(fight);
  const position = groups.findIndex(({ key }) => key === active);

  for (let step = 1; step <= groups.length; step += 1) {
    const index = position + step;
    const fighter = groups[index % groups.length]!.fighters.find(canAct);

    if (fighter) {
      return { ...fight, round: fight.round + (index >= groups.length ? 1 : 0), activeFighterId: fighter.id };
    }
  }
  return fight;
}

export function undoTurn(fight: Fight, before: Fight, after: Fight): Fight {
  const isSameTurn = fight.round === after.round && fight.activeFighterId === after.activeFighterId;
  return isSameTurn
    ? withValidTurn({ ...fight, round: before.round, activeFighterId: before.activeFighterId }, fight)
    : fight;
}

function withValidTurn(fight: Fight, before: Fight): Fight {
  const isActing = (id: string | null) => fight.fighters.some((fighter) => fighter.id === id && !fighter.isOut);

  if (fight.round === 0 || isActing(fight.activeFighterId)) {
    return fight;
  }

  const key = activeGroupKey(before);
  const sameGroup = fight.fighters.find((fighter) => fighter.groupKey === key && canAct(fighter));
  const next = sameGroup
    ? { ...fight, activeFighterId: sameGroup.id }
    : nextTurn({ ...fight, activeFighterId: before.activeFighterId });

  return isActing(next.activeFighterId)
    ? next
    : { ...fight, activeFighterId: fight.fighters.find(({ isOut }) => !isOut)?.id ?? null };
}

export function startRounds(fight: Fight): Fight {
  const started = nextTurn({ ...fight, round: 1, activeFighterId: null });
  return withValidTurn(started, started);
}

export function changeFighter(fight: Fight, id: string, change: (fighter: Fighter) => Fighter): Fight {
  const fighters = fight.fighters.map((fighter) => (fighter.id === id ? change(fighter) : fighter));
  return withValidTurn({ ...fight, fighters }, fight);
}

export function takeOut(fight: Fight, id: string): Fight {
  return changeFighter(fight, id, (fighter) => ({ ...fighter, isOut: true }));
}

export function undoTakeOut(fight: Fight, id: string, before: Fight, after: Fight): Fight {
  const isSameTurn = fight.round === after.round && fight.activeFighterId === after.activeFighterId;
  const { round, activeFighterId } = isSameTurn ? before : fight;
  return changeFighter({ ...fight, round, activeFighterId }, id, (fighter) => ({ ...fighter, isOut: false }));
}

export function withInitiatives(fight: Fight, initiatives: ReadonlyMap<string, number | null>): Fight {
  const fighters = fight.fighters.map((fighter) =>
    initiatives.has(fighter.groupKey) ? { ...fighter, initiative: initiatives.get(fighter.groupKey)! } : fighter,
  );
  return withValidTurn({ ...fight, fighters }, fight);
}

export function canMoveGroup(groups: readonly FightGroup[], key: string, offset: -1 | 1): boolean {
  const index = groups.findIndex((group) => group.key === key);
  const neighbour = groups[index + offset];
  return index >= 0 && neighbour !== undefined && neighbour.initiative === groups[index]!.initiative;
}

export function moveGroup(fight: Fight, key: string, offset: -1 | 1): Fight {
  const groups = turnOrder(fight.fighters);

  if (!canMoveGroup(groups, key, offset)) {
    return fight;
  }

  const index = groups.findIndex((group) => group.key === key);
  const moved = groups.with(index, groups[index + offset]!).with(index + offset, groups[index]!);
  return withValidTurn({ ...fight, fighters: moved.flatMap(({ fighters }) => fighters) }, fight);
}

export function groupNameOf(fighters: readonly Fighter[]): string {
  return [...new Set(fighters.map(({ name }) => name))].join(', ');
}
