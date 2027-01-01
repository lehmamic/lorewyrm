import type { Inventory, InventoryItem } from '@lorewyrm/plugin-api';

export const refOf = (item: InventoryItem) => ('entry' in item ? ['entry', item.entry] : ['name', item.name]);

const heldBy = (item: InventoryItem) => ('holds' in item && item.holds !== undefined ? [item.holds] : []);

export const groupKeyOf = (item: InventoryItem) => JSON.stringify([...refOf(item), item.note ?? '', ...heldBy(item)]);

export function inOrder<Item>(items: readonly Item[], idOf: (item: Item) => string, order: readonly string[] = []) {
  const ranks = new Map(order.map((id, rank) => [id, rank]));
  const rankOf = (item: Item) => ranks.get(idOf(item)) ?? order.length;
  return items.toSorted((left, right) => rankOf(left) - rankOf(right));
}

type OrderedChange = {
  order: readonly string[];
  before: Inventory;
  after: Inventory;
  // Removed ids that the change brings back, they keep their place in the order.
  returning?: ReadonlySet<string>;
};

// A new copy of an entry goes behind its siblings, another new item is last. Removed ids stay, so that undo finds the place again.
export function keptOrder({ order, before, after, returning = new Set() }: OrderedChange): string[] {
  const created = Object.keys(after).filter(
    (id) => !Object.hasOwn(before, id) && !(returning.has(id) && order.includes(id)),
  );
  const next = order.filter((id) => !created.includes(id));
  const placed = new Set(Object.keys(after).filter((id) => !created.includes(id)));
  for (const id of created) {
    const key = groupKeyOf(after[id]!);
    const carried = 'entry' in after[id]! ? Object.keys(after).filter((other) => placed.has(other)) : [];
    const sibling = inOrder(carried, (other) => other, next).findLast((other) => groupKeyOf(after[other]!) === key);
    if (sibling !== undefined && next.includes(sibling)) {
      next.splice(next.indexOf(sibling) + 1, 0, id);
    }
    placed.add(id);
  }
  return next;
}

// Why: the first order of a character is written without what was removed before, so undo finds the place by the former neighbour.
export function withFormerPlaces(order: readonly string[], former: readonly string[], ids: readonly string[]) {
  return ids
    .filter((id) => !order.includes(id))
    .reduce<readonly string[]>((next, id) => {
      const neighbour = former.slice(0, former.indexOf(id)).findLast((other) => next.includes(other));
      return next.toSpliced(neighbour === undefined ? 0 : next.indexOf(neighbour) + 1, 0, id);
    }, order);
}

export function movedOrder(
  ids: readonly string[],
  units: readonly (readonly string[])[],
  from: number,
  to: number,
): string[] {
  const next = units.toSpliced(from, 1).toSpliced(to, 0, units[from]!).flat();
  const moving = new Set(next);
  let place = 0;
  return ids.map((id) => (moving.has(id) ? next[place++]! : id));
}
