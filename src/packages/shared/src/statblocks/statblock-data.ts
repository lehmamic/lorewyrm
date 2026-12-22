import type { StatblockData } from '@lorewyrm/plugin-api';

import { isJsonObject, parseJson } from '../compendium/parse-json';

export type StatblockValue = StatblockData[string];

export type StatblockDraft = { own: StatblockData; base: StatblockData | null };

export function parseStatblockData(json: string | null | undefined): StatblockData {
  const data = parseJson(json);

  return isJsonObject(data) ? (data as StatblockData) : {};
}

function sorted(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((entry) => JSON.stringify(sorted(entry))).sort();
  }
  return isJsonObject(value)
    ? Object.fromEntries(
        Object.entries(value)
          .sort(([left], [right]) => left.localeCompare(right))
          .map(([key, entry]) => [key, sorted(entry)]),
      )
    : value;
}

function isSame(left: StatblockValue | undefined, right: StatblockValue | undefined): boolean {
  return JSON.stringify(sorted(left)) === JSON.stringify(sorted(right));
}

export function resolveDraft({ own, base }: StatblockDraft): StatblockData {
  return { ...base, ...own };
}

export function resetValue({ own, base }: StatblockDraft, id: string): StatblockDraft {
  return { base, own: Object.fromEntries(Object.entries(own).filter(([key]) => key !== id)) };
}

export function setValue(draft: StatblockDraft, id: string, value: StatblockValue | null): StatblockDraft {
  const inherited = draft.base?.[id];
  const isEmpty = value === null || value === '' || (Array.isArray(value) && value.length === 0);
  const isUnset = value === null || (isEmpty && inherited === undefined);

  return isUnset || (draft.base !== null && isSame(value, inherited))
    ? resetValue(draft, id)
    : { ...draft, own: { ...draft.own, [id]: value } };
}

export function isChanged({ own, base }: StatblockDraft, id: string): boolean {
  return base !== null && own[id] !== undefined;
}
