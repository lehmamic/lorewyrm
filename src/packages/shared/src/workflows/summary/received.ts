import type { PluginPack, SheetSection, Workflow } from '@lorewyrm/plugin-api';

import { boundKey } from '../../character-sheet/bind-value';
import type { ShownOrigin } from '../../character-sheet/features/use-entry-origin';
import type { CurrentId } from '../../character-sheet/inventory-taking-off';
import { partsOf } from '../../character-sheet/inventory-unpack';
import { itemName, type SheetContent, shownEntries, shownItems } from '../../character-sheet/sheet-content';
import { arrangeSections, sheetLayout } from '../../character-sheet/sheet-layout';
import { groupedEntries, type RoleFilter } from '../../features/feature-groups';
import { traceEntries } from '../../rule-engine/character-entries';
import type { Localize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';

export type ReceivedItem = {
  id: string;
  entryId: string | null;
  name: string;
  quantity: number;
  origins: ShownOrigin[];
};

export type ReceivedGroup = {
  id: string;
  widget: 'entries' | 'inventory';
  label: string | null;
  fieldLabel: string;
  items: ReceivedItem[];
};

type ReceivedContext = {
  pack: PluginPack;
  workflow: Pick<Workflow, 'preview'>;
  localize: Localize;
  originsOf: (entryId: string, filter?: RoleFilter) => ShownOrigin[];
};

function shownSections(
  sheet: NonNullable<PluginPack['sheet']>,
  { preview = [] }: ReceivedContext['workflow'],
  content: SheetContent,
): SheetSection[] {
  const { header, start, main, side, panels } = arrangeSections(sheetLayout(sheet, content), false);
  const onSheet = [...header, ...start, ...main, ...side, ...panels.flatMap((panel) => panel.sections)];
  const previewed = preview.flatMap((id) =>
    sheet.sections.filter((section) => section.id === id && section.area === 'preview' && !onSheet.includes(section)),
  );
  return [...onSheet, ...previewed];
}

// The packs that are not carried themselves because the plugin unpacked them, by the entry of each part.
function packsByPart(
  { character, find }: SheetContent,
  carried: ReadonlySet<string>,
  currentId: CurrentId,
): Map<string, string[]> {
  const packs = new Map<string, string[]>();
  const pending = traceEntries(character, find).map(({ id }) => currentId(id));
  const opened = new Set<string>();
  for (let id = pending.shift(); id !== undefined; id = pending.shift()) {
    if (opened.has(id) || carried.has(id)) {
      continue;
    }
    opened.add(id);
    for (const { entry } of partsOf(find(id), currentId)) {
      packs.set(entry, [...(packs.get(entry) ?? []), id]);
      pending.push(entry);
    }
  }
  return packs;
}

// What the entries and inventory fields of the sheet and the preview show, in their names, order and groups.
export function received(
  content: SheetContent,
  { pack, workflow, localize, originsOf }: ReceivedContext,
): ReceivedGroup[] {
  const { find } = content;
  const nameOf = (id: string) => {
    const entry = find(id);
    return entry ? localize(entry.name) : id;
  };
  const known = (id: string | null) => (id && find(id) ? id : null);
  const seen = new Set<string>();
  const unseen = (ids: readonly string[]) => ids.filter((id) => !seen.has(id) && seen.add(id));
  let isInventoryListed = false;

  const carriedItems = (): ReceivedItem[] => {
    const items = shownItems(content);
    const entryIdOf = ({ item }: (typeof items)[number]) => ('entry' in item ? (item.entry ?? null) : null);
    const currentId = (id: string) => find(id)?.id ?? id;
    const carried = new Set(items.flatMap((item) => entryIdOf(item) ?? []).map(currentId));
    const packs = packsByPart(content, carried, currentId);
    return items.map((item) => {
      const entryId = entryIdOf(item);
      const unpacked = (entryId && packs.get(currentId(entryId))) || [];
      return {
        id: item.id,
        entryId: known(entryId),
        name: itemName(item, localize),
        quantity: item.quantity,
        origins: [
          ...(entryId ? originsOf(entryId) : []),
          ...unpacked.map((id): ShownOrigin => ({ kind: 'entry', entryId: id, from: nameOf(id), detail: null })),
        ],
      };
    });
  };

  const sections = pack.sheet ? shownSections(pack.sheet, workflow, content) : [];
  return sections
    .flatMap(({ fields }) => fields)
    .flatMap((field) => {
      const { widget } = field;
      if (widget !== 'entries' && widget !== 'inventory') {
        return [];
      }
      const fieldLabel = field.label ? localize(field.label) : valueLabel(pack, boundKey(field.bind), localize);
      const group = (id: string, label: string | null, items: ReceivedItem[]): ReceivedGroup[] =>
        items.length > 0 ? [{ id: `${field.id}-${id}`, widget, label, fieldLabel, items }] : [];
      if (widget === 'inventory') {
        const items = isInventoryListed ? [] : carriedItems();
        isInventoryListed = true;
        return group('items', null, items);
      }
      const entries = shownEntries(field, content);
      const ids = unseen(entries.map(({ id }) => id));
      const itemsOf = (shown: readonly string[]) =>
        shown.map((id) => ({ id, entryId: known(id), name: nameOf(id), quantity: 1, origins: originsOf(id, field) }));
      const groups = groupedEntries(ids, content.data.stats);
      if (groups) {
        return groups.flatMap(({ id, label, entryIds }) =>
          group(id, label ? localize(label) : null, itemsOf(entryIds)),
        );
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

// Only new entries and what a quantity has grown by.
export function newSince(before: readonly ReceivedGroup[], groups: readonly ReceivedGroup[]): ReceivedGroup[] {
  const had = new Map<string, number>();
  const keyOf = ({ widget }: ReceivedGroup, { entryId, name }: ReceivedItem) => `${widget} ${entryId ?? name}`;
  for (const group of before) {
    for (const item of group.items) {
      const key = keyOf(group, item);
      had.set(key, (had.get(key) ?? 0) + item.quantity);
    }
  }
  return groups.flatMap((group) => {
    const items = group.items.flatMap((item) => {
      const key = keyOf(group, item);
      const known = Math.min(had.get(key) ?? 0, item.quantity);
      had.set(key, (had.get(key) ?? 0) - known);
      return item.quantity > known ? [{ ...item, quantity: item.quantity - known }] : [];
    });
    return items.length > 0 ? [{ ...group, items }] : [];
  });
}
