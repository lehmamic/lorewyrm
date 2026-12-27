import type { FindEntry } from '@lorewyrm/plugin-api';

import type { Localize } from '../rule-engine/use-localize';

export type TextPart =
  { kind: 'text'; text: string; isTermList?: boolean } | { kind: 'entry'; entryId: string; text: string };

export function textPart(text: string): TextPart {
  return { kind: 'text', text };
}

export function textParts(text: string | undefined): TextPart[] | undefined {
  return text ? [textPart(text)] : undefined;
}

export function termListParts(text: string | undefined): TextPart[] | undefined {
  return text ? [{ kind: 'text', text, isTermList: true }] : undefined;
}

export function entryPart(id: string, find: FindEntry, localize: Localize): TextPart {
  const entry = find(id);
  return entry ? { kind: 'entry', entryId: id, text: localize(entry.name) } : textPart(id);
}

export function joinParts(groups: readonly (readonly TextPart[])[], separator = ', '): TextPart[] {
  return groups.flatMap((group, position) => (position === 0 ? group : [textPart(separator), ...group]));
}

export function partsText(parts: readonly TextPart[]): string {
  return parts.map(({ text }) => text).join('');
}
