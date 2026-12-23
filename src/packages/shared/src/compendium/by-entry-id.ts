export type IdentifiedEntry = { readonly id: string; readonly replacedIds?: readonly string[] | null };

export function byEntryId<T>(items: readonly T[], identify: (item: T) => IdentifiedEntry): Map<string, T> {
  const index = new Map(items.flatMap((item) => (identify(item).replacedIds ?? []).map((id) => [id, item] as const)));
  items.forEach((item) => index.set(identify(item).id, item));
  return index;
}
