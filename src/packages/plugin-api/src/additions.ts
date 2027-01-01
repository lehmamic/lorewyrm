import { currencyErrors } from './currency-errors.ts';
import { matchesFilter } from './entry-filter.ts';
import type { AdditionKind, AdditionRoll, AdditionTerms, AdditionWay, Entry, ItemContent } from './v1/schema-types.ts';

export type AdditionLoss = AdditionRoll['loses'][number];

export type AdditionOutcome = { added: boolean; takes: AdditionLoss[] };

function parts(way: AdditionWay): AdditionLoss[] {
  return [...(way.cost ? (['cost'] as const) : []), ...(way.consumes ? (['item'] as const) : [])];
}

// A way with a roll and no total counts as a failed roll
export function additionOutcome(way: AdditionWay, rollTotal: number | undefined): AdditionOutcome {
  const { roll } = way;
  if (!roll || (rollTotal !== undefined && rollTotal >= roll.target)) {
    return { added: true, takes: parts(way) };
  }
  return { added: false, takes: parts(way).filter((part) => roll.loses.includes(part)) };
}

export function itemContentOf(itemContents: readonly ItemContent[] | undefined, item: Entry): ItemContent | undefined {
  return itemContents?.find(({ items }) => matchesFilter(item, items));
}

export function mayHold(itemContents: readonly ItemContent[] | undefined, item: Entry, held: Entry): boolean {
  const content = itemContentOf(itemContents, item);
  return content !== undefined && matchesFilter(held, content.holds);
}

export function additionKindErrors({ id, terms, currencies }: AdditionKind): string[] {
  if (!currencies) {
    return [];
  }
  return terms
    ? currencyErrors(`addition kind '${id}': currencies`, currencies)
    : [`addition kind '${id}' has currencies but no terms: only the hook additionTerms asks a price, set terms: true`];
}

function repeated(ids: readonly string[]): string[] {
  return [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
}

function wayErrors(entry: string, way: AdditionWay, currencies: ReadonlySet<string>): string[] {
  const where = `the way "${way.id}" of "${entry}"`;
  const unknown = way.cost && !currencies.has(way.cost.currency) ? [way.cost.currency] : [];
  const lost = (way.roll?.loses ?? []).filter((part) => !parts(way).includes(part));
  return [
    ...unknown.map(
      (currency) => `${where} costs "${currency}", which is no key of the currencies of the kind. Add it there.`,
    ),
    ...lost.map(
      (part) => `${where} loses "${part}" on a failed roll, but has no ${part === 'cost' ? 'cost' : 'consumes'}.`,
    ),
  ];
}

export function additionTermsErrors(
  kind: AdditionKind | undefined,
  asked: readonly string[],
  { offered, entries = {} }: AdditionTerms,
): string[] {
  if (!kind?.terms) {
    return ['the hook answers terms for a kind without terms: true, which the app never asks. Set terms on the kind.'];
  }
  const currencies = new Set((kind.currencies ?? []).map(({ key }) => key));
  const answered = Object.keys(entries);
  return [
    ...(!offered && answered.length > 0
      ? ['the kind is not offered, but the answer has entries. Leave them out.']
      : []),
    ...answered
      .filter((entry) => !asked.includes(entry))
      .map((entry) => `the answer has "${entry}", which was not asked. Answer only the asked entries.`),
    ...Object.entries(entries).flatMap(([entry, terms]) =>
      'ways' in terms
        ? [
            ...repeated(terms.ways.map(({ id }) => id)).map(
              (id) => `"${entry}" has two ways "${id}". Give every way an id of its own.`,
            ),
            ...terms.ways.flatMap((way) => wayErrors(entry, way, currencies)),
          ]
        : [],
    ),
  ];
}
