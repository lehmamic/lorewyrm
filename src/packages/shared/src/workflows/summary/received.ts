import { type PluginPack, traceEntries } from '@lorewyrm/plugin-api';

import { boundKey } from '../../character-sheet/bind-value';
import { itemName, type SheetContent, shownEntries, shownItems } from '../../character-sheet/sheet-content';
import { arrangeSections, sheetLayout } from '../../character-sheet/sheet-layout';
import { groupedEntries, originsOf } from '../../features/feature-groups';
import type { Localize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';

export type ReceivedItem = {
  id: string;
  entryId: string | null;
  name: string;
  quantity: number;
  originIds: string[];
};

export type ReceivedGroup = { id: string; label: string | null; fieldLabel: string; items: ReceivedItem[] };

function sheetFields(sheet: NonNullable<PluginPack['sheet']>, content: SheetContent) {
  const { header, start, main, side, panels } = arrangeSections(sheetLayout(sheet, content), false);
  const sections = [...header, ...start, ...main, ...side, ...panels.flatMap((panel) => panel.sections)];
  return sections.flatMap(({ fields }) => fields);
}

// What the entries and inventory fields of the sheet show, in their names, order and groups.
export function received(pack: PluginPack, content: SheetContent, localize: Localize): ReceivedGroup[] {
  const { find } = content;
  const origins = new Map(
    traceEntries(content.character, find).map((one) => [
      one.id as string,
      originsOf(one).flatMap((origin) => (origin.kind === 'entry' ? [origin.entryId] : [])),
    ]),
  );
  const nameOf = (id: string) => {
    const entry = find(id);
    return entry ? localize(entry.name) : id;
  };
  const itemOf = (id: string, entryId: string | null, name: string, quantity = 1): ReceivedItem => ({
    id,
    entryId: entryId && find(entryId) ? entryId : null,
    name,
    quantity,
    originIds: (entryId && origins.get(entryId)) || [],
  });
  const seen = new Set<string>();
  const unseen = (ids: readonly string[]) => ids.filter((id) => !seen.has(id) && seen.add(id));

  return (pack.sheet ? sheetFields(pack.sheet, content) : []).flatMap((field) => {
    if (field.widget !== 'entries' && field.widget !== 'inventory') {
      return [];
    }
    const fieldLabel = field.label ? localize(field.label) : valueLabel(pack, boundKey(field.bind), localize);
    const group = (id: string, label: string | null, items: ReceivedItem[]) =>
      items.length > 0 ? [{ id: `${field.id}-${id}`, label, fieldLabel, items }] : [];
    if (field.widget === 'inventory') {
      const items = shownItems(content).map((item) => {
        const entryId = 'entry' in item.item ? (item.item.entry ?? null) : null;
        return itemOf(item.id, entryId, itemName(item, localize), item.quantity);
      });
      return group('items', null, items);
    }
    const entries = shownEntries(field, content);
    const ids = unseen(entries.map(({ id }) => id));
    const itemsOf = (shown: readonly string[]) => shown.map((id) => itemOf(id, id, nameOf(id)));
    const groups = groupedEntries(ids, content.data.stats);
    if (groups) {
      return groups.flatMap(({ id, label, entryIds }) => group(id, label ? localize(label) : null, itemsOf(entryIds)));
    }
    if (field.groupLabels) {
      const levelOf = (id: string) => entries.find((entry) => entry.id === id)?.level ?? 0;
      return [...new Set(ids.map(levelOf))]
        .sort((left, right) => left - right)
        .flatMap((level) => {
          const label = field.groupLabels![level];
          return group(
            String(level),
            label ? localize(label) : null,
            itemsOf(ids.filter((id) => levelOf(id) === level)),
          );
        });
    }
    return group('all', null, itemsOf(ids));
  });
}
