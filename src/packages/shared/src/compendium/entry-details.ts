import { type Entry, groupOf, type PluginPack } from '@lorewyrm/plugin-api';

import type { Localize } from '../rule-engine/use-localize';
import { isJsonObject } from './parse-json';
import { readEntryView } from './read-entry-view';

export type EntryWeight = { label: string; amount: number };

export type EntryHint = { id: string; label: string | null; value: string; isVerbatim?: boolean; isTermList?: boolean };

export type EntryDetails = {
  kind: string | null;
  weight: EntryWeight | null;
  price: string | null;
  hints: EntryHint[];
};

const noDetails: EntryDetails = { kind: null, weight: null, price: null, hints: [] };

export function readEntryDetails(
  entry: Pick<Entry, 'type' | 'tags' | 'data'> | null,
  views: PluginPack['entryViews'],
  localize: Localize,
): EntryDetails {
  const view = entry && views?.[entry.type];
  if (!view || !isJsonObject(entry.data)) {
    return noDetails;
  }
  const { subtitle, facts, badges } = readEntryView(view, entry.data, localize);
  const group = groupOf(view, entry);
  const weight = facts.find(({ id }) => id === 'weight');
  const amount = weight ? Number(weight.value) : Number.NaN;

  return {
    kind: group ? localize(group.label) : subtitle,
    weight: weight && Number.isFinite(amount) ? { label: weight.label, amount } : null,
    price: facts.find(({ id }) => id === 'price')?.value ?? null,
    hints: [
      ...facts
        .filter(({ id }) => id !== 'weight' && id !== 'price')
        .map(({ id, label, value, isVerbatim, isTermList }) => ({ id, label, value, isVerbatim, isTermList })),
      ...badges.map(({ id, label }) => ({ id, label: null, value: label })),
    ],
  };
}
