import { type PluginPack, type PrintField, type PrintPart, rarityOf } from '@lorewyrm/plugin-api';

import { bindValue } from '../../character-sheet/bind-value';
import { detailText, isPlayerText } from '../../character-sheet/detail-text';
import {
  itemName,
  type SheetContent,
  shownAttacks,
  shownEntries,
  shownItems,
} from '../../character-sheet/sheet-content';
import { signed } from '../../character-sheet/signed';
import type { Measures } from '../../measures/use-measures';
import type { Localize } from '../../rule-engine/use-localize';

export type PrintSheetContent = SheetContent & {
  name: string;
  pack: PluginPack;
  localize: Localize;
  measures: Measures;
};

export type PrintListItem = { key: string; text: string; isEquipped?: boolean };

const traitPattern = /^\*{3}([^*\n]+?)[.:]?\*{3}/gm;
const spellType = 'spell';

export function traitNames(description: string): string[] {
  return [...description.matchAll(traitPattern)].map((match) => match[1]!.trim());
}

function withoutRepeats(items: readonly PrintListItem[]): PrintListItem[] {
  return items.filter(({ text }, index) => items.findIndex((other) => other.text === text) === index);
}

export function entryItems(part: PrintPart, content: PrintSheetContent): PrintListItem[] {
  const { localize } = content;
  const entries = part.bind ? shownEntries({ ...part, bind: part.bind }, content) : [];
  const items = entries
    .filter(({ entry }) => !part.tags || part.tags.some((tag) => entry?.tags?.includes(tag)))
    .flatMap(({ id, entry }) => {
      const name = entry ? localize(entry.name) : id;
      const traits = part.traits && entry?.description ? traitNames(localize(entry.description)) : [];
      return (traits.length > 0 ? traits : [name]).map((text, index) => ({ key: `${id}-${index}`, text }));
    });
  return withoutRepeats([...(part.prefix ? [{ key: 'prefix', text: localize(part.prefix) }] : []), ...items]);
}

export function inventoryItems(content: PrintSheetContent): PrintListItem[] {
  const { localize, pack } = content;
  return shownItems(content).map((item) => {
    const rarity = item.entry && rarityOf(pack, item.entry);
    const name = `${itemName(item, localize)}${rarity ? ` (${localize(rarity.name)})` : ''}`;
    return {
      key: item.id,
      text: `${name}${item.quantity > 1 ? ` ×${item.quantity}` : ''}`,
      isEquipped: item.isEquipped === true,
    };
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

export function textItems(part: PrintPart, content: PrintSheetContent): PrintListItem[] {
  return (part.fields ?? []).flatMap((field) =>
    (fieldText(field, content) ?? '')
      .split('\n')
      .map((text) => text.trim())
      .filter((text) => text !== '')
      .map((text, index) => ({ key: `${field.id}-${index}`, text })),
  );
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
      default:
        return [];
    }
  });
}
