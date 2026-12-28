import { type CharacterDraft, type CharacterEntry, purchasedRole } from '@lorewyrm/plugin-api';

export type Purchase = {
  entryId: string;
  bundle?: number;
  // In pieces, 0 gives all of it back.
  quantity: number;
  // Where a purchase that was given back goes again.
  at?: number;
};

export const isPurchase = (entry: Pick<CharacterEntry, 'as'>) => entry.as === purchasedRole;

// Everything but what was bought: the same entry can be there both ways.
export function ownEntries({ entries }: Pick<CharacterDraft, 'entries'>): CharacterEntry[] {
  return entries.filter((entry) => !isPurchase(entry));
}

export function purchasesOf(character: Pick<CharacterDraft, 'entries'> | null): CharacterEntry[] {
  return character?.entries.filter(isPurchase) ?? [];
}

export function quantityOf(purchases: readonly CharacterEntry[], { id, bundle }: CharacterEntry): number {
  const found = purchases.find((one) => one.id === id && one.bundle === bundle);
  return found ? (found.quantity ?? 1) : 0;
}

export function withPurchase(
  entries: readonly CharacterEntry[],
  { entryId, bundle, quantity, at }: Purchase,
): CharacterEntry[] {
  const isSame = (entry: CharacterEntry) => isPurchase(entry) && entry.id === entryId && entry.bundle === bundle;
  const bought: CharacterEntry[] =
    quantity > 0 ? [{ id: entryId, as: purchasedRole, quantity, ...(bundle !== undefined && { bundle }) }] : [];
  if (entries.some(isSame)) {
    return entries.flatMap((entry) => (isSame(entry) ? bought : [entry]));
  }
  return entries.toSpliced(at ?? entries.length, 0, ...bought);
}

// As the server compares them: the same elements in the same order.
export function samePurchases(left: readonly CharacterEntry[], right: readonly CharacterEntry[]): boolean {
  const keyOf = (purchases: readonly CharacterEntry[]) =>
    JSON.stringify(purchases.map(({ id, bundle, quantity }) => [id, bundle, quantity]));
  return keyOf(left) === keyOf(right);
}
