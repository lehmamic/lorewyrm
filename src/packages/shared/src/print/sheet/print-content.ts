import {
  type Entry,
  type Explanation,
  type PluginPack,
  type PrintField,
  type PrintPart,
  rarityOf,
  type SheetField,
} from '@lorewyrm/plugin-api';

import { type ShownAction, shownActions } from '../../character-sheet/actions';
import { bindValue } from '../../character-sheet/bind-value';
import { detailText, isPlayerText } from '../../character-sheet/detail-text';
import { type InventoryRow, inventoryRows } from '../../character-sheet/inventory-rows';
import { itemStateOf } from '../../character-sheet/item-states';
import {
  itemName,
  type SheetContent,
  shownAttacks,
  shownEntries,
  type ShownEntry,
  shownItems,
} from '../../character-sheet/sheet-content';
import { signed } from '../../character-sheet/signed';
import type { RechargeText } from '../../character-sheet/use-recharge-text';
import { ruleShortTextOf } from '../../compendium/short-text';
import { noteParts } from '../../links/note-parts';
import { partsText } from '../../links/text-part';
import type { Measures } from '../../measures/use-measures';
import type { Localize } from '../../rule-engine/use-localize';
import { valueLabel } from '../../rule-engine/value-label';

export type PrintSheetContent = SheetContent & {
  name: string;
  pack: PluginPack;
  localize: Localize;
  measures: Measures;
  rechargeText: RechargeText;
  isLocked: (entryId: string) => boolean;
};

export type PrintTextItem = {
  key: string;
  text: string;
  detail?: string;
  isName?: boolean;
  isEquipped?: boolean;
  marks?: readonly string[];
};

export type PrintUses = { name: string; max: number; rest: string | null; note?: string };

export type PrintActionItem = { key: string; action: ShownAction; group: string | null; uses: PrintUses | null };

export type PrintListItem = PrintTextItem | PrintActionItem;

const traitPattern = /^\*{3}([^*\n]+?)[.:]?\*{3}/gm;
const spellType = 'spell';

export function traitNames(description: string): string[] {
  return [...description.matchAll(traitPattern)].map((match) => match[1]!.trim());
}

function withoutRepeats(items: readonly PrintTextItem[]): PrintTextItem[] {
  const isSame = (one: PrintTextItem, other: PrintTextItem) =>
    one.text === other.text && one.detail === other.detail && one.marks?.join() === other.marks?.join();
  return items.filter((item, index) => items.findIndex((other) => isSame(item, other)) === index);
}

function plainNote(note: Explanation | undefined, { localize, measures }: PrintSheetContent): string | undefined {
  return note && partsText(noteParts(note, localize, measures.text));
}

export function entryNote({ id, note }: ShownEntry, content: PrintSheetContent): string | undefined {
  return content.isLocked(id) ? undefined : plainNote(note, content);
}

type EntriesPart = PrintPart & Pick<SheetField, 'from'>;

export function entryItems(part: EntriesPart, content: PrintSheetContent): PrintTextItem[] {
  const { isLocked, localize, measures } = content;
  const shortTextFor = (id: string, entry: Entry) =>
    part.summaries && !isLocked(id) ? ruleShortTextOf(entry, localize, measures.text) : null;
  const entries = part.bind ? shownEntries({ ...part, bind: part.bind }, content) : [];
  const items = entries
    .filter(({ entry }) => !part.tags || part.tags.some((tag) => entry?.tags?.includes(tag)))
    .flatMap((shown): PrintTextItem[] => {
      const { id, entry } = shown;
      const note = entryNote(shown, content);
      const name = entry ? localize(entry.name) : id;
      const traits = part.traits && entry?.description ? traitNames(localize(entry.description)) : [];
      if (traits.length > 0) {
        const named = traits.map((text, index) => ({ key: `${id}-${index}`, text, isName: true }));
        return note ? [...named, { key: `${id}-note`, text: note }] : named;
      }
      const detail = entry && shortTextFor(id, entry);
      return [{ key: `${id}-0`, text: name, isName: true, ...(detail && { detail }), ...(note && { marks: [note] }) }];
    });
  return withoutRepeats([
    ...(part.prefix ? [{ key: 'prefix', text: localize(part.prefix), isName: true }] : []),
    ...items,
  ]);
}

export function inventoryItems(content: PrintSheetContent): PrintTextItem[] {
  const { localize, measures, pack } = content;
  const state = itemStateOf(pack);
  const marksOf = ({ shown, states }: InventoryRow) =>
    state && states.has(state.id) && shown.states.some(({ id }) => id === state.id)
      ? [measures.text(localize(state.label))]
      : [];
  const lines = new Map<string, { row: InventoryRow; quantity: number }>();
  for (const row of inventoryRows(shownItems(content))) {
    const key = row.isByCopy ? [row.group, row.isEquipped, ...row.states].join(':') : row.key;
    lines.set(key, { row: lines.get(key)?.row ?? row, quantity: (lines.get(key)?.quantity ?? 0) + row.quantity });
  }
  return [...lines].map(([key, { row, quantity }]) => {
    const rarity = row.shown.entry && rarityOf(pack, row.shown.entry);
    const name = `${itemName(row.shown, localize)}${rarity ? ` (${localize(rarity.name)})` : ''}`;
    const text = `${name}${quantity > 1 ? ` ×${quantity}` : ''}`;
    return { key, text, isEquipped: row.isEquipped === true, marks: marksOf(row) };
  });
}

export function fieldText(field: Pick<PrintField, 'bind' | 'signed'>, content: PrintSheetContent): string | null {
  const { character, data, localize, measures, name, pack } = content;
  if (!field.bind) {
    return null;
  }
  if (field.bind === 'name') {
    return name;
  }
  const bound = bindValue(field.bind, { character, stats: data.stats });
  switch (bound?.kind) {
    case 'text':
      return measures.text(localize(bound.text));
    case 'entries':
      return entryItems({ kind: 'entries', bind: field.bind }, content)
        .map(({ text }) => text)
        .join(', ');
    case 'value': {
      if (typeof bound.value === 'number' && field.signed) {
        return signed(bound.value);
      }
      const text = detailText(field.bind, String(bound.value), pack, localize);
      return isPlayerText(field.bind) ? text : measures.text(text);
    }
    default:
      return null;
  }
}

export function textItems(part: PrintPart, content: PrintSheetContent): PrintTextItem[] {
  return (part.fields ?? []).flatMap((field) =>
    (fieldText(field, content) ?? '')
      .split('\n')
      .map((text) => text.trim())
      .filter((text) => text !== '')
      .map((text, index) => ({ key: `${field.id}-${index}`, text })),
  );
}

export function actionItems(content: PrintSheetContent): PrintActionItem[] {
  const { localize, pack, rechargeText } = content;
  const groups = pack.sheet?.actionGroups ?? [];
  return shownActions(content, localize, groups).map((action) => {
    const group = groups.find(({ id }) => id === action.group);
    const { resource } = action;
    const properties = [action.range, action.properties, ...action.marks.map(({ label }) => label)];
    return {
      key: action.id,
      action: { ...action, properties: properties.filter(Boolean).join(', ') || null },
      group: group ? localize(group.label) : null,
      uses: resource && {
        name: valueLabel(pack, resource.key, localize),
        max: resource.max,
        rest: rechargeText(resource),
        note: plainNote(resource.note, content),
      },
    };
  });
}

export function isAbsentText(part: PrintPart, content: PrintSheetContent): boolean {
  return (
    part.kind === 'text' &&
    (part.fields ?? []).every(({ bind }) => bind?.startsWith('texts.')) &&
    textItems(part, content).length === 0
  );
}

export function listItems(part: PrintPart, content: PrintSheetContent): PrintListItem[] | null {
  switch (part.kind) {
    case 'entries':
      return entryItems(part, content);
    case 'inventory':
      return inventoryItems(content);
    case 'text':
      return textItems(part, content);
    case 'actions':
      return actionItems(content);
    default:
      return null;
  }
}

export function printedAttacks(content: PrintSheetContent) {
  const levels = new Map((content.data.stats.entries ?? []).map(({ id, level }) => [id, level]));
  return shownAttacks(content).filter(
    ({ entry }) => entry?.split(':')[1] !== spellType || (levels.get(entry) ?? 0) === 0,
  );
}

export function printedSpells(part: PrintPart, content: PrintSheetContent) {
  const entries = part.bind ? shownEntries({ ...part, bind: part.bind }, content) : [];
  return [...entries].sort((left, right) => (left.level ?? 0) - (right.level ?? 0));
}

type RollSource = { kind: string; rolls?: readonly string[] };

export function printedRolls(sources: readonly RollSource[], content: PrintSheetContent) {
  return sources.flatMap(({ kind, rolls = [] }) => {
    switch (kind) {
      case 'ability':
        return rolls.flatMap((id) => content.data.rolls.find((roll) => roll.id === id) ?? []);
      case 'attacks':
        return printedAttacks(content);
      case 'actions':
        return actionItems(content).flatMap(({ action }) => action.checks.map(({ roll }) => roll));
      default:
        return [];
    }
  });
}
