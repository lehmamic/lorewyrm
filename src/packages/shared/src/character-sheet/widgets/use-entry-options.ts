import { type EntryFilter, entrySectionKey, hasEntryOrder, type PluginPack } from '@lorewyrm/plugin-api';

import { useEntryFactsLine } from '../../compendium/use-entry-facts-line';
import { useSectionLabel } from '../../compendium/use-section-label';
import { useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import type { Localize } from '../../rule-engine/use-localize';

// The entries of a filter as options of a combobox, under the headings and in the order of the rule system.
export function useEntryOptions(pack: PluginPack, filter: EntryFilter | undefined, localize: Localize) {
  const { sections, status, retry } = useOfferedEntries(pack, filter);
  const sectionLabel = useSectionLabel(pack.entryTypes);
  const factsOf = useEntryFactsLine();
  const options = sections.flatMap((section) => {
    const group = sectionLabel(section) ?? undefined;
    return section.items.map(({ entry }) => ({
      value: entry.id,
      label: localize(entry.name),
      description: factsOf(entry, pack.entryViews) ?? undefined,
      group,
      groupId: entrySectionKey(section),
      keywords: group ? [group] : undefined,
    }));
  });

  return { options, keepsOrder: hasEntryOrder(pack.entryViews, filter?.types), status, retry };
}
