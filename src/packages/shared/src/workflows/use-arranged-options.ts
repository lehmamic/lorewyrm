import { type Entry, entrySectionKey, hasEntryOrder, type OptionGroup, type PluginPack } from '@lorewyrm/plugin-api';

import { useEntryFactsLine } from '../compendium/use-entry-facts-line';
import { useSectionLabel } from '../compendium/use-section-label';
import { useSortEntries } from '../compendium/use-sort-entries';

type Arrangeable = { id: string; facts?: string };

export type ArrangedOptions<T> = { options: T[]; groups: ReadonlyMap<string, OptionGroup> };

export function useArrangedOptions(pack: PluginPack) {
  const sortEntries = useSortEntries(pack.entryViews);
  const labelOf = useSectionLabel(pack.entryTypes);
  const factsOf = useEntryFactsLine();

  return <T extends Arrangeable>(
    options: readonly T[],
    types: readonly string[] | undefined,
    entryOf: (id: string) => Entry | null | undefined,
  ): ArrangedOptions<T> => {
    const known: { option: T; entry: Entry }[] = [];
    const unknown: T[] = [];
    for (const option of options) {
      const entry = entryOf(option.id);
      if (entry) {
        const facts = option.facts ?? factsOf(entry, pack.entryViews) ?? undefined;
        known.push({ option: { ...option, facts }, entry });
      } else {
        unknown.push(option);
      }
    }
    const groups = new Map<string, OptionGroup>();
    if (!hasEntryOrder(pack.entryViews, types)) {
      const described = new Map(known.map(({ option }) => [option.id, option]));
      return { options: options.map((option) => described.get(option.id) ?? option), groups };
    }
    const sections = sortEntries(known, ({ entry }) => entry, types);
    const orders = new Map<string, number>();
    for (const section of sections) {
      const label = labelOf(section);
      const key = entrySectionKey(section);
      if (label !== null && section.kind !== 'other') {
        orders.set(key, orders.size);
        section.items.forEach(({ option }) => groups.set(option.id, { order: orders.get(key)!, label }));
      }
    }
    return {
      options: [...sections.flatMap((section) => section.items.map(({ option }) => option)), ...unknown],
      groups,
    };
  };
}

// A group the plugin states for an option of this list wins for the whole list.
export function withSectionGroups<T extends { id: string; group?: OptionGroup }>(
  options: T[],
  groups: ReadonlyMap<string, OptionGroup>,
): T[] {
  return options.some(({ group }) => group)
    ? options
    : options.map((option) => ({ ...option, group: groups.get(option.id) }));
}
