import type { SheetField } from '@lorewyrm/plugin-api';

import type { ChosenList } from '../../features/chosen-lists';
import { groupedEntries } from '../../features/feature-groups';
import { featureRows } from '../../features/feature-rows';
import { type PlacementField, placementOf } from '../../features/placement';
import { traceEntries } from '../../rule-engine/character-entries';
import { type SheetContent, shownAttacks, shownEntries, shownFields, shownItems } from '../sheet-content';
import type { SheetLayout } from '../sheet-layout';

export type LooseChoices = {
  inFields: Map<SheetField, ChosenList[]>;
  inTabs: Map<string, ChosenList[]>;
  onSheet: ChosenList[];
};

function entryIdsOf(field: SheetField, content: SheetContent): string[] {
  switch (field.widget) {
    case 'entries':
      return shownEntries(field, content).map(({ id }) => id);
    case 'actions':
      return (content.data.stats.actions ?? []).flatMap(({ entry }) => entry ?? []);
    case 'attacks':
      return shownAttacks(content).flatMap(({ entry }) => entry ?? []);
    case 'inventory':
      return shownItems(content).flatMap(({ item }) => ('entry' in item ? [item.entry] : []));
    default:
      return [];
  }
}

export function canGroup(field: SheetField, entryIds: readonly string[], content: SheetContent): boolean {
  return (
    field.widget === 'entries' && !field.table && !field.facts && groupedEntries(entryIds, content.data.stats) !== null
  );
}

export function looseChoices(
  { others, tabs }: Pick<SheetLayout, 'others' | 'tabs'>,
  content: SheetContent,
  lists: readonly ChosenList[],
  changeable: readonly ChosenList[],
  isLocked: (entryId: string) => boolean,
): LooseChoices {
  const loose: LooseChoices = { inFields: new Map(), inTabs: new Map(), onSheet: [] };
  if (changeable.length === 0) {
    return loose;
  }
  const byId = new Map<string, SheetField>();
  const fields = others.flatMap((section) =>
    shownFields(section.fields, content).map((field): PlacementField => {
      const id = `${section.id}/${field.id}`;
      const entryIds = entryIdsOf(field, content);
      byId.set(id, field);
      return { id, tab: section.tab ?? null, isGrouped: canGroup(field, entryIds, content), entryIds };
    }),
  );
  const visible = new Set(
    fields
      .filter(({ isGrouped }) => isGrouped)
      .flatMap(({ entryIds }) =>
        featureRows(entryIds, content.data.stats, content.character.choices, { lists, changeable, isLocked }),
      ),
  );
  const traced = traceEntries(content.character, content.find);
  const add = <Key>(into: Map<Key, ChosenList[]>, key: Key, list: ChosenList) =>
    into.set(key, [...(into.get(key) ?? []), list]);

  for (const list of changeable.filter(({ featureId }) => !featureId || !visible.has(featureId))) {
    const placement = placementOf(list, fields, traced, tabs[0]?.id ?? null);
    switch (placement.kind) {
      case 'field':
        add(loose.inFields, byId.get(placement.fieldId)!, list);
        break;
      case 'tab':
        add(loose.inTabs, placement.tabId, list);
        break;
      case 'sheet':
        loose.onSheet.push(list);
        break;
    }
  }
  return loose;
}
