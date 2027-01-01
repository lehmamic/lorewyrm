import {
  type CharacterDraft,
  type CharacterPlay,
  type CraftingWork,
  type DerivedStats,
  type Entry,
  type EntryFilter,
  type Explanation,
  type FindEntry,
  type InventoryItem,
  matchesFilter,
  type PluginPack,
  type RollDescription,
  type SheetField,
} from '@lorewyrm/plugin-api';

import { linkedTextParts } from '../links/note-parts';
import { traceEntries } from '../rule-engine/character-entries';
import type { PackFind } from '../rule-engine/pack-find';
import type { Localize } from '../rule-engine/use-localize';
import { bindValue, boundKey } from './bind-value';
import { entriesOfHolding } from './holding/holding-state';
import { inOrder } from './inventory-order';
import { statesOn } from './item-states';
import type { Resource } from './resource-recharge';
import type { CharacterSheetData } from './use-character-sheet';

export type ShownDetails = {
  own: ReadonlySet<SheetField>;
  rules: ReadonlySet<SheetField>;
  isEditor: boolean;
  aliases: readonly string[];
};

export type SheetContent = {
  character: CharacterDraft;
  data: CharacterSheetData;
  find: PackFind;
  details?: ShownDetails;
  groupedKeys?: ReadonlySet<string>;
};

export type ItemsContent = {
  find: FindEntry;
  character: Pick<CharacterDraft, 'play'>;
  data: Pick<CharacterSheetData, 'stats'>;
};

type ResourceContent = Pick<SheetContent, 'character' | 'groupedKeys'> & { data: Pick<CharacterSheetData, 'stats'> };

export type ShownEntry = {
  id: string;
  entry: Entry | null;
  roles?: readonly string[];
  level?: number;
  note?: Explanation;
};

export type ShownResource = Resource & { key: string; used: number };

export type ShownState = { id: string; isOn: boolean; lock?: Explanation };

export type ShownItem = {
  id: string;
  item: InventoryItem;
  entry: Entry | null;
  quantity: number;
  inventoryIndex: number;
  isEquipped: boolean | null;
  slot?: string;
  states: readonly ShownState[];
};

const isBelow = (key: string, parent: string) => key === parent || key.startsWith(`${parent}.`);

function activeEntries({ character, data, find }: SheetContent): ShownEntry[] {
  if (data.stats.entries) {
    return data.stats.entries.map((active) => ({ ...active, entry: find(active.id) }));
  }
  return traceEntries(character, find).flatMap(({ id, entry, sources }) => {
    const roles = sources.map(({ role }) => role);
    return entry ? [{ id, entry, roles: roles.includes(undefined) ? undefined : (roles as string[]) }] : [];
  });
}

function withCurrentIds(filter: EntryFilter, find: FindEntry): EntryFilter {
  const currentId = (id: string) => find(id)?.id ?? id;
  const { ids, exceptIds } = filter;
  return {
    ...filter,
    ...(ids && { ids: ids.map(currentId) }),
    ...(exceptIds && { exceptIds: exceptIds.map(currentId) }),
  };
}

type EntriesField = Pick<SheetField, 'bind' | 'roles' | 'exceptRoles' | 'from'>;

export function shownEntries(field: EntriesField, content: SheetContent): ShownEntry[] {
  const bound = bindValue(field.bind, { character: content.character, stats: content.data.stats });
  if (bound?.kind !== 'entries') {
    return [];
  }
  const from = field.from && withCurrentIds(field.from, content.find);
  return activeEntries(content).filter(({ id, entry, roles }) => {
    const isWanted = !field.roles || (roles ?? []).some((role) => field.roles!.includes(role));
    const isHidden = roles !== undefined && roles.every((role) => field.exceptRoles?.includes(role));
    const filtered = entry ?? { id, type: id.split(':')[1]!, name: { en: id } };
    return filtered.type === bound.type && isWanted && !isHidden && matchesFilter(filtered, from);
  });
}

function usedOf({ character }: ResourceContent, key: string, max: number): number {
  return Math.min(max, character.play?.used?.[key] ?? 0);
}

export function resourceOf(key: string, content: SheetContent): ShownResource | null {
  const resource = content.data.stats.resources?.[key];
  return resource && resource.max > 0 ? { ...resource, key, used: usedOf(content, key, resource.max) } : null;
}

export function shownResources(field: SheetField, content: ResourceContent): ShownResource[] {
  const parent = field.bind === 'resources' ? null : boundKey(field.bind);
  return Object.entries(content.data.stats.resources ?? {}).flatMap(([key, resource]) => {
    const isWanted = parent === null || isBelow(key, parent);
    if (
      !isWanted ||
      resource.max <= 0 ||
      content.groupedKeys?.has(key) ||
      field.except?.some((excluded) => isBelow(key, excluded))
    ) {
      return [];
    }
    return [{ ...resource, key, used: usedOf(content, key, resource.max) }];
  });
}

export function shownValues(field: SheetField, { data }: SheetContent): { key: string; value: number }[] {
  const parent = boundKey(field.bind);
  return Object.entries(data.stats.values)
    .filter(
      ([key, value]) =>
        isBelow(key, parent) &&
        !field.except?.some((excluded) => isBelow(key, excluded)) &&
        (value !== 0 || !(field.flags || field.hideEmpty)),
    )
    .map(([key, value]) => ({ key, value }));
}

export function damageOf(roll: RollDescription, rolls: readonly RollDescription[]): RollDescription[] {
  if (roll.type !== 'attack' && roll.type !== 'save') {
    return [];
  }
  return (
    roll.damage ?? (roll.entry ? rolls.filter(({ entry, type }) => entry === roll.entry && type === 'damage') : [])
  );
}

export function isAttackRoll({ type }: RollDescription, damage: readonly RollDescription[]): boolean {
  return type === 'attack' || (type === 'save' && damage.length > 0);
}

export function shownAttacks({ data }: SheetContent): RollDescription[] {
  return data.rolls.flatMap((roll) => {
    const damage = damageOf(roll, data.rolls);
    return roll.entry && isAttackRoll(roll, damage) ? [{ ...roll, damage }] : [];
  });
}

export function inventoryOf(character: ItemsContent['character'], stats: DerivedStats): Record<string, InventoryItem> {
  return character.play?.inventory ?? stats.inventory ?? {};
}

function badgeEntries(entryIds: readonly string[], views: PluginPack['entryViews']): string[] {
  const types = new Set(entryIds.map((id) => id.split(':')[1]!));
  return [...types].flatMap((type) => views?.[type]?.badges?.flatMap(({ entry }) => entry ?? []) ?? []);
}

// Why: a queued change can outlive its work when an undo fails, what is left of it is no work.
export function worksOf(play: CharacterPlay | undefined): [string, CraftingWork][] {
  return Object.entries(play?.crafting ?? {}).filter(([, work]) => 'entry' in work && 'cost' in work);
}

function notedEntries({ entries = [], resources = {} }: Partial<DerivedStats>): string[] {
  return [...entries, ...Object.values(resources)].flatMap(({ note }) =>
    Object.values(note ?? {}).flatMap((text) =>
      linkedTextParts(text).flatMap((part) => (part.kind === 'entry' ? [part.entryId] : [])),
    ),
  );
}

export function usedEntries(
  character: CharacterDraft,
  data: CharacterSheetData | null,
  views?: PluginPack['entryViews'],
): string[] {
  const items = Object.values(inventoryOf(character, data?.stats ?? { values: {} }));
  return [
    ...(data?.stats.entries ?? []).map(({ id }) => id),
    ...badgeEntries(
      (data?.stats.entries ?? []).map(({ id }) => id),
      views,
    ),
    ...(data?.stats.actions ?? []).flatMap(({ entry }) => entry ?? []),
    ...(data?.stats.actions ?? []).flatMap(({ marks = [] }) =>
      marks.flatMap((mark) => ('entry' in mark ? [mark.entry] : [])),
    ),
    ...notedEntries(data?.stats ?? {}),
    ...(character.additions ?? []).map(({ id }) => id),
    ...items.flatMap((item) => ('entry' in item ? [item.entry, ...(item.holds ? [item.holds] : [])] : [])),
    ...worksOf(character.play).map(([, { entry }]) => entry),
    ...entriesOfHolding(character.play),
    ...Object.keys(character.play?.conditions ?? {}),
  ];
}

export function shownItems({ character, data, find }: ItemsContent): ShownItem[] {
  const items = Object.entries(inventoryOf(character, data.stats));
  const statsByEntry = new Map(
    items.flatMap(([id, item]) => {
      const stats = data.stats.inventory?.[id];
      return 'entry' in item && stats ? [[item.entry, stats] as const] : [];
    }),
  );
  const shown = items.map(([id, item], inventoryIndex): ShownItem => {
    const derived = data.stats.inventory?.[id];
    const known = derived ?? ('entry' in item ? statsByEntry.get(item.entry) : undefined);
    const isEquippable = known !== undefined && 'equipped' in known && known.equipped !== undefined;
    const derivedEquipped = derived && 'equipped' in derived ? derived.equipped : undefined;
    const equipped = 'equipped' in item ? item.equipped : derivedEquipped;
    const offered = known && 'states' in known ? Object.keys(known.states ?? {}) : [];
    const locks = known && 'stateLocks' in known ? known.stateLocks : undefined;
    const on = statesOn(item);
    return {
      id,
      item,
      entry: 'entry' in item ? find(item.entry) : null,
      quantity: item.quantity,
      inventoryIndex,
      isEquipped: isEquippable ? equipped === true : null,
      slot: known && 'slot' in known ? known.slot : undefined,
      states: offered.map((state) => ({ id: state, isOn: on.includes(state), lock: locks?.[state] })),
    };
  });
  return inOrder(shown, ({ id }) => id, character.play?.inventoryOrder);
}

export function itemName({ id, item, entry }: ShownItem, localize: Localize): string {
  if ('name' in item) {
    return item.name;
  }
  return entry ? localize(entry.name) : (item.entry ?? id);
}

export function hasContent(field: SheetField, content: SheetContent): boolean {
  switch (field.widget) {
    case 'aliases':
      return (content.details?.aliases.length ?? 0) > 0;
    case 'entries':
      return shownEntries(field, content).length > 0 || (!!field.table && !!content.groupedKeys?.size);
    case 'resource-list':
      return shownResources(field, content).length > 0;
    case 'value-list':
      return shownValues(field, content).length > 0;
    case 'actions':
      return (content.data.stats.actions?.length ?? 0) > 0;
    default: {
      const bound = bindValue(field.bind, { character: content.character, stats: content.data.stats });
      return bound !== null && (bound.kind !== 'value' || (bound.value !== 0 && bound.value !== ''));
    }
  }
}

export function shownFields(fields: readonly SheetField[], content: SheetContent): SheetField[] {
  const { details } = content;
  return fields.filter((field) => {
    if (details?.own.has(field)) {
      return details.isEditor || hasContent(field, content);
    }
    const hidesEmpty = field.hideEmpty || (details?.rules.has(field) && !details.isEditor);
    return !hidesEmpty || hasContent(field, content);
  });
}
