import type { DerivedStats, Explanation, InventoryItem, ItemState, PluginPack } from '@lorewyrm/plugin-api';

export function itemStateOf(pack: PluginPack): ItemState | null {
  const fields = pack.sheet?.sections.flatMap((section) => section.fields ?? []) ?? [];
  return fields.find((field) => field.itemState)?.itemState ?? null;
}

export function statesOn(item: InventoryItem | undefined): string[] {
  const states = item && 'states' in item ? (item.states ?? {}) : {};
  return Object.entries(states).flatMap(([id, isOn]) => (isOn ? [id] : []));
}

export function statePlaces({ limit }: ItemState, stats: DerivedStats): number | null {
  return limit ? (stats.resources?.[limit.resource]?.max ?? 0) : null;
}

/** Items that have the state: all of them, and those of one entry. */
export type StateHolders = { taken: number; alike: number };

type Candidate = { isOn: boolean; lock?: Explanation };

// Why one function: what stops switching a state on is also what is wrong with one that stayed on.
export function stateObstacle(
  { isOn, lock }: Candidate,
  { taken, alike }: StateHolders,
  { single, limit }: ItemState,
  places: number | null,
): Explanation | null {
  const own = isOn ? 1 : 0;
  if (lock) {
    return lock;
  }
  if (single && alike > own) {
    return single;
  }
  return limit && places !== null && taken - own >= places ? limit.reason : null;
}
