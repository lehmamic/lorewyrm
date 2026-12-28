import type { Locale } from '../i18n/locale';

export type ListTarget = { readonly id: string; readonly name: string };
export type ListTargetGroup<T> = { target: ListTarget | null; items: T[] };

export const noTarget = 'none';

export function groupByTarget<T>(
  items: readonly T[],
  targetsOfItem: (item: T) => readonly ListTarget[],
  locale: Locale,
): ListTargetGroup<T>[] {
  const groups = new Map<string | null, ListTargetGroup<T>>();

  for (const item of items) {
    const targets = targetsOfItem(item);

    for (const target of targets.length > 0 ? targets : [null]) {
      const key = target?.id ?? null;
      const group = groups.get(key) ?? { target, items: [] };
      group.items.push(item);
      groups.set(key, group);
    }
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
  targetsOfItem: (item: T) => readonly ListTarget[],
  locale: Locale,
): ListTarget[] {
  return groupByTarget(items, targetsOfItem, locale).flatMap(({ target }) => target ?? []);
}

export function knownFilter(filter: string | null, targets: readonly ListTarget[]): string | null {
  return filter === noTarget || targets.some(({ id }) => id === filter) ? filter : null;
}

export function matchesFilter(targets: readonly ListTarget[], filter: string | null): boolean {
  if (filter === null) {
    return true;
  }
  return filter === noTarget ? targets.length === 0 : targets.some(({ id }) => id === filter);
}
