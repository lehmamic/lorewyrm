import type { PointsChange } from '../character-sheet/hit-points';
import type { NpcVitalsValue } from '../npcs/npc-vitals-values';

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
  entryId: string | null;
  statblockId: string | null;
  npcId: string | null;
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
  temporaryHitPoints: number;
  conditions: readonly FighterCondition[];
  isOut: boolean;
  // Set for a hazard of the encounter, whose side means nothing
  hazardId: string | null;
  // Set for an NPC that keeps hit points and conditions on its article
  liveNpcId?: string;
  // What its stat block says, whatever maximum the game master has set
  statblockMaximumHitPoints?: number | null;
};

export type Fight = {
  round: number;
  activeFighterId: string | null;
  fighters: readonly Fighter[];
  removedFighterIds: readonly string[];
};

export type FightGroup = { key: string; initiative: number | null; fighters: readonly Fighter[] };

export const limitOf = (max: number | null) => max ?? Number.MAX_SAFE_INTEGER;

type LiveValues = Pick<Fighter, 'maximumHitPoints' | 'damage' | 'statblockMaximumHitPoints'>;

export function withVitals<F extends LiveValues>(fighter: F, vitals: NpcVitalsValue | undefined): F {
  if (!vitals) {
    return fighter;
  }
  const maximum = vitals.maximumHitPoints ?? fighter.statblockMaximumHitPoints ?? null;

  return {
    ...fighter,
    maximumHitPoints: maximum,
    damage: Math.min(vitals.damage, limitOf(maximum)),
    temporaryHitPoints: vitals.temporaryHitPoints,
    conditions: vitals.conditions,
  };
}

export function withLiveVitals(fight: Fight, vitalsOf: (npcId: string) => NpcVitalsValue | undefined): Fight {
  if (!fight.fighters.some(({ liveNpcId }) => liveNpcId)) {
    return fight;
  }
  const fighters = fight.fighters.map((fighter) =>
    fighter.liveNpcId ? withVitals(fighter, vitalsOf(fighter.liveNpcId)) : fighter,
  );
  return { ...fight, fighters };
}

type Points = Pick<Fighter, 'maximumHitPoints' | 'damage' | 'temporaryHitPoints'>;

export function withPoints<F extends Points>(fighter: F, change: PointsChange): F {
  const { used, temporary } = change({
    max: limitOf(fighter.maximumHitPoints),
    used: fighter.damage,
    temporary: fighter.temporaryHitPoints,
  });

  return { ...fighter, damage: used, temporaryHitPoints: temporary };
}

export function isDown({
  characterId,
  maximumHitPoints,
  damage,
}: Pick<Fighter, 'characterId' | 'maximumHitPoints' | 'damage'>): boolean {
  return characterId === null && maximumHitPoints !== null && damage >= maximumHitPoints;
}

export const isHazard = ({ hazardId }: Pick<Fighter, 'hazardId'>) => hazardId !== null;

// A hazard without an initiative is in the fight and not in the turn order.
export const isWaiting = (fighter: Pick<Fighter, 'hazardId' | 'initiative'>) =>
  isHazard(fighter) && fighter.initiative === null;

const takesTurns = (fighter: Fighter) => !fighter.isOut && !isWaiting(fighter);

const canAct = (fighter: Fighter) => takesTurns(fighter) && !isDown(fighter);

export function turnOrder(fighters: readonly Fighter[]): FightGroup[] {
  const groups = new Map<string, Fighter[]>();
  fighters
    .filter((fighter) => !isWaiting(fighter))
    .forEach((fighter) => groups.set(fighter.groupKey, [...(groups.get(fighter.groupKey) ?? []), fighter]));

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
  return withValidTurn(withTurnBefore(fight, before, after), fight);
}

function withValidTurn(fight: Fight, before: Fight): Fight {
  const isActing = (id: string | null) => fight.fighters.some((fighter) => fighter.id === id && takesTurns(fighter));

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
    : { ...fight, activeFighterId: fight.fighters.find(takesTurns)?.id ?? null };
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

function withTurnBefore(fight: Fight, before: Fight, after: Fight): Fight {
  const isSameTurn = fight.round === after.round && fight.activeFighterId === after.activeFighterId;
  const { round, activeFighterId } = before;
  const isStillHere = activeFighterId === null || fight.fighters.some(({ id }) => id === activeFighterId);
  return isSameTurn && isStillHere ? { ...fight, round, activeFighterId } : fight;
}

export function undoTakeOut(fight: Fight, id: string, before: Fight, after: Fight): Fight {
  return fight.fighters.some((fighter) => fighter.id === id)
    ? changeFighter(withTurnBefore(fight, before, after), id, (fighter) => ({ ...fighter, isOut: false }))
    : fight;
}

export function removeFighters(fight: Fight, ids: readonly string[]): Fight {
  const isRemoved = ({ id }: Fighter) => ids.includes(id);
  const leaving = fight.fighters.map((fighter) => (isRemoved(fighter) ? { ...fighter, isOut: true } : fighter));
  // The turn is passed on while they are still in the order
  const passed = withValidTurn({ ...fight, fighters: leaving }, fight);

  return {
    ...passed,
    fighters: passed.fighters.filter((fighter) => !isRemoved(fighter)),
    removedFighterIds: [...new Set([...fight.removedFighterIds, ...ids])],
  };
}

function withFighterBack(fighters: readonly Fighter[], fighter: Fighter, before: readonly Fighter[]): Fighter[] {
  const place = before.findIndex(({ id }) => id === fighter.id);
  const isMate = ({ groupKey }: Fighter) => groupKey === fighter.groupKey;
  const indexOf = (neighbour: Fighter | undefined) => fighters.findIndex(({ id }) => id === neighbour?.id);
  const isHere = (other: Fighter) => indexOf(other) >= 0;
  const earlier = before.slice(0, place).filter(isHere);
  const later = before.slice(place + 1).filter(isHere);
  const previousMate = earlier.findLast(isMate);
  const nextMate = later.find(isMate);
  const index = !previousMate && nextMate ? indexOf(nextMate) : indexOf(previousMate ?? earlier.at(-1)) + 1;
  const { initiative } = fighters.find(isMate) ?? fighter;

  return fighters.toSpliced(index, 0, { ...fighter, initiative });
}

export function undoRemove(fight: Fight, ids: readonly string[], before: Fight, after: Fight): Fight {
  const missing = before.fighters.filter(
    ({ id }) => ids.includes(id) && !fight.fighters.some((fighter) => fighter.id === id),
  );

  if (missing.length === 0) {
    return fight;
  }

  const fighters = missing.reduce<readonly Fighter[]>(
    (current, fighter) => withFighterBack(current, fighter, before.fighters),
    fight.fighters,
  );
  const removedFighterIds = fight.removedFighterIds.filter((id) => !ids.includes(id));
  return withValidTurn(withTurnBefore({ ...fight, fighters, removedFighterIds }, before, after), fight);
}

export function withInitiatives(fight: Fight, initiatives: ReadonlyMap<string, number | null>): Fight {
  const changed = (fighter: Fighter) =>
    initiatives.has(fighter.groupKey) ? { ...fighter, initiative: initiatives.get(fighter.groupKey)! } : fighter;
  const fighters = fight.fighters.map(changed);
  const leaving = fight.fighters.map((fighter) =>
    takesTurns(fighter) && !takesTurns(changed(fighter)) ? { ...fighter, isOut: true } : fighter,
  );
  if (!leaving.some(({ id, isOut }) => isOut && id === fight.activeFighterId)) {
    return withValidTurn({ ...fight, fighters }, fight);
  }
  // The turn is passed on while they are still in the order
  const passed = withValidTurn({ ...fight, fighters: leaving }, fight);
  return withValidTurn({ ...passed, fighters }, passed);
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
  const fighters = [...moved.flatMap(({ fighters }) => fighters), ...fight.fighters.filter(isWaiting)];
  return withValidTurn({ ...fight, fighters }, fight);
}

export function groupNameOf(fighters: readonly Fighter[]): string {
  return [...new Set(fighters.map(({ name }) => name))].join(', ');
}
