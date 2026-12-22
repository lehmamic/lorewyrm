import type { Locale } from '../i18n/locale';

export type ListTarget = { readonly id: string; readonly name: string };
export type ListTargetGroup<T> = { target: ListTarget | null; items: T[] };

export const noTarget = 'none';

export function groupByTarget<T>(
  items: readonly T[],
  targetOf: (item: T) => ListTarget | null | undefined,
  locale: Locale,
): ListTargetGroup<T>[] {
  const groups = new Map<string | null, ListTargetGroup<T>>();

  for (const item of items) {
    const target = targetOf(item) ?? null;
    const key = target?.id ?? null;
    const group = groups.get(key) ?? { target, items: [] };
    group.items.push(item);
    groups.set(key, group);
  }

  const collator = new Intl.Collator(locale, { numeric: true });
  return [...groups.values()].sort((left, right) => {
    if (!left.target || !right.target) {
      return Number(!left.target) - Number(!right.target);
    }
    return collator.compare(left.target.name, right.target.name);
  });
}

export function targetsOf<T>(
  items: readonly T[],
  targetOf: (item: T) => ListTarget | null | undefined,
  locale: Locale,
): ListTarget[] {
  return groupByTarget(items, targetOf, locale).flatMap(({ target }) => target ?? []);
}

export function knownFilter(filter: string | null, targets: readonly ListTarget[]): string | null {
  return filter === noTarget || targets.some(({ id }) => id === filter) ? filter : null;
}

export function matchesFilter(target: ListTarget | null | undefined, filter: string | null): boolean {
  return filter === null || (target?.id ?? noTarget) === filter;
}
