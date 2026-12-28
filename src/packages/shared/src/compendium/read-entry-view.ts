import type { EntryView, EntryViewFact } from '@lorewyrm/plugin-api';

import type { Localize } from '../rule-engine/use-localize';
import type { EntryBadge } from './entry-badge';
import type { EntryFact } from './entry-fact';
import type { EntryScore } from './entry-score';
import { formatModifier } from './format-modifier';
import { isJsonObject, type JsonObject } from './parse-json';

export const EntryValueFormat = {
  Text: 'text' as EntryValueFormat,
  Signed: 'signed' as EntryValueFormat,
  Fraction: 'fraction' as EntryValueFormat,
  Flags: 'flags' as EntryValueFormat,
  Price: 'price' as EntryValueFormat,
};
export type EntryValueFormat = 'text' | 'signed' | 'fraction' | 'flags' | 'price';

export type ViewFact = EntryFact & { id: string; isListOnly?: boolean };
export type ViewBadge = EntryBadge & { isListOnly?: boolean; entry?: string; description?: string };
export type EntryViewValues = {
  isStatblock: boolean;
  subtitle: string | null;
  facts: ViewFact[];
  badges: ViewBadge[];
  scores: EntryScore[];
};

const fractions: Record<number, string> = { 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' };

export function valueAt(data: JsonObject, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>((value, key) => (isJsonObject(value) && Object.hasOwn(value, key) ? value[key] : undefined), data);
}

function numberOf(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function numberAt(data: JsonObject, path: string | undefined): number | null {
  return path === undefined ? null : numberOf(valueAt(data, path));
}

function textOf(value: unknown): string | null {
  if (typeof value === 'string') {
    return value === '' ? null : value;
  }
  const number = numberOf(value);
  return number === null ? null : String(number);
}

function flagsOf(value: unknown, flags: EntryViewFact['flags'], localize: Localize): string | null {
  if (!isJsonObject(value)) {
    return typeof value === 'string' ? textOf(value) : null;
  }
  const labels = (flags ?? [])
    .filter(({ key }) => Object.hasOwn(value, key) && value[key] === true)
    .map(({ label }) => localize(label));
  return labels.length === 0 ? null : labels.join(', ');
}

function priceOf(value: unknown, currencies: EntryViewFact['currencies'], localize: Localize): string | null {
  if (!isJsonObject(value)) {
    return null;
  }
  const amount = numberOf(value.amount);
  const currency = currencies?.find(({ key }) => key === value.currency);
  return amount === null || !currency ? null : `${amount} ${localize(currency.label)}`;
}

function formatValue(
  value: unknown,
  { format = EntryValueFormat.Text, flags, currencies }: Pick<EntryViewFact, 'format' | 'flags' | 'currencies'>,
  localize: Localize,
): string | null {
  const number = numberOf(value);

  switch (format) {
    case EntryValueFormat.Text:
      return textOf(value);
    case EntryValueFormat.Signed:
      return number === null ? null : formatModifier(number);
    case EntryValueFormat.Fraction:
      return (number === null ? null : fractions[number]) ?? textOf(value);
    case EntryValueFormat.Flags:
      return flagsOf(value, flags, localize);
    case EntryValueFormat.Price:
      return priceOf(value, currencies, localize);
    default:
      return null;
  }
}

function readFact(fact: EntryViewFact, data: JsonObject, localize: Localize): ViewFact[] {
  const value = formatValue(valueAt(data, fact.path), fact, localize);
  if (value === null) {
    return [];
  }
  const detail = fact.detail === undefined ? null : textOf(valueAt(data, fact.detail));
  return [
    {
      id: fact.id,
      label: localize(fact.label),
      value: detail === null ? value : `${value} (${detail})`,
      ...(fact.format === EntryValueFormat.Price && { isVerbatim: true }),
      ...(fact.format === EntryValueFormat.Flags && { isTermList: true }),
      isListOnly: fact.listOnly === true,
    },
  ];
}

export function readEntryView(view: EntryView, data: JsonObject, localize: Localize): EntryViewValues {
  const { subtitle, facts = [], badges = [], scores = [] } = view;

  return {
    isStatblock: scores.length > 0,
    subtitle: subtitle ? formatValue(valueAt(data, subtitle.path), subtitle, localize) : null,
    facts: facts.flatMap((fact) => readFact(fact, data, localize)),
    badges: badges
      .filter(({ path }) => valueAt(data, path) === true)
      .map(({ id, label, listOnly, entry, description }) => ({
        id,
        label: localize(label),
        isListOnly: listOnly === true,
        ...(entry && { entry }),
        ...(description && { description: localize(description) }),
      })),
    scores: scores.flatMap(({ id, label, score: path, modifier, save }) => {
      const score = numberAt(data, path);
      return score === null
        ? []
        : [
            {
              key: id,
              label: localize(label),
              score,
              modifier: numberAt(data, modifier),
              save: numberAt(data, save),
            },
          ];
    }),
  };
}
