import type { CharacterPlay, HeldFacility, HoldingTurn } from '@lorewyrm/plugin-api';

export type Facilities = Record<string, HeldFacility>;

export type TakenTurn = { number: number; turn: HoldingTurn };

// Why: a queued change can outlive its facility when an undo fails, what is left of it is no facility.
export function facilitiesOf(play: CharacterPlay | undefined): Facilities {
  return Object.fromEntries(
    Object.entries(play?.holding?.facilities ?? {}).filter(([, held]) => 'entry' in held && 'size' in held),
  );
}

export function takenTurns(play: CharacterPlay | undefined): TakenTurn[] {
  return Object.entries(play?.holding?.turns ?? {})
    .filter(([, turn]) => 'days' in turn)
    .map(([number, turn]) => ({ number: Number(number), turn }))
    .sort((first, second) => second.number - first.number);
}

const lastTurn = (play: CharacterPlay | undefined) => takenTurns(play)[0]?.number ?? 0;

export function dueTurns(play: CharacterPlay | undefined): number {
  return Math.max(0, (play?.holding?.called ?? 0) - lastTurn(play));
}

export const nextTurn = (play: CharacterPlay | undefined) => lastTurn(play) + 1;

export const nextCall = (play: CharacterPlay | undefined) => Math.max(play?.holding?.called ?? 0, lastTurn(play)) + 1;

export function hasHolding(play: CharacterPlay | undefined): boolean {
  return Object.keys(facilitiesOf(play)).length > 0 || takenTurns(play).length > 0;
}

export const isUnderConstruction = ({ size, build }: HeldFacility) => build?.size.id === size.id;

export const HoldingLink = {
  Connected: 'connected' as HoldingLink,
  Asked: 'asked' as HoldingLink,
  Asks: 'asks' as HoldingLink,
  None: 'none' as HoldingLink,
};
export type HoldingLink = 'connected' | 'asked' | 'asks' | 'none';

export type HoldingOwner = { id: string; play: CharacterPlay };

export function linkBetween(one: HoldingOwner, other: HoldingOwner): HoldingLink {
  const wants = one.play.holding?.partners?.[other.id] === true;
  const isWanted = other.play.holding?.partners?.[one.id] === true;
  if (wants) {
    return isWanted ? HoldingLink.Connected : HoldingLink.Asked;
  }
  return isWanted ? HoldingLink.Asks : HoldingLink.None;
}

export function entriesOfHolding(play: CharacterPlay | undefined): string[] {
  const inTurns = takenTurns(play).flatMap(({ turn: { orders = [], built = [], event } }) => [
    ...orders.map(({ entry }) => entry),
    ...built.map(({ entry }) => entry),
    ...[...orders.flatMap(({ results = [] }) => results), ...(event?.results ?? [])].flatMap((result) =>
      'entry' in result ? [result.entry] : [],
    ),
    ...(event ? [event.table] : []),
  ]);
  return [...new Set([...Object.values(facilitiesOf(play)).map(({ entry }) => entry), ...inTurns])];
}
