import { currencyErrors } from './currency-errors.ts';
import type { CraftingPrice, FacilityTerms, Holding, HoldingAnswer } from './v1/schema-types.ts';

export function holdingErrors(holding: Holding): string[] {
  return currencyErrors('holding.currencies', holding.currencies);
}

function repeated(ids: readonly string[]): string[] {
  return [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
}

function facilityErrors(
  entry: string,
  { limit, sizes, orders = [] }: FacilityTerms,
  currencies: ReadonlySet<string>,
  limits: ReadonlySet<string>,
): string[] {
  const where = `the facility "${entry}"`;
  const sizeIds = sizes.map(({ id }) => id);
  const prices: (Pick<CraftingPrice, 'currency'> | undefined)[] = [
    ...sizes.flatMap(({ cost, enlarge }) => [cost, enlarge?.cost]),
    ...orders.flatMap(({ cost, yields = [] }) => [cost, ...yields.filter((one) => 'money' in one)]),
  ];
  const unknownCurrencies = prices.flatMap((price) =>
    price && !currencies.has(price.currency) ? [price.currency] : [],
  );
  return [
    ...[...new Set(unknownCurrencies)].map(
      (currency) => `${where} names the currency "${currency}", which is no key of holding.currencies. Add it there.`,
    ),
    ...(limit !== undefined && !limits.has(limit)
      ? [`${where} counts for the limit "${limit}", which the answer does not have. Add it to limits.`]
      : []),
    ...repeated(sizeIds).map((id) => `${where} has two sizes "${id}". Give every size an id of its own.`),
    ...repeated(orders.map(({ id }) => id)).map(
      (id) => `${where} has two orders "${id}". Give every order an id of its own.`,
    ),
    ...orders.flatMap(({ id, sizes: only = [] }) =>
      only
        .filter((size) => !sizeIds.includes(size))
        .map((size) => `the order "${id}" of ${where} asks for the size "${size}", which the facility does not have.`),
    ),
  ];
}

export function holdingAnswerErrors(holding: Holding | undefined, { holding: terms }: HoldingAnswer): string[] {
  if (!terms) {
    return [];
  }
  if (!holding) {
    return ['the hook answers a holding, but the app asks for none without holding in the pack. Declare pack.holding.'];
  }
  const { limits = [], facilities } = terms;
  const currencies = new Set(holding.currencies.map(({ key }) => key));
  const limitIds = limits.map(({ id }) => id);
  return [
    ...repeated(limitIds).map((id) => `two limits have the id "${id}". Give every limit an id of its own.`),
    ...Object.entries(facilities).flatMap(([entry, facility]) =>
      facilityErrors(entry, facility, currencies, new Set(limitIds)),
    ),
  ];
}
