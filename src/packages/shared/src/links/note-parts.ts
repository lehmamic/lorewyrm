import type { Explanation } from '@lorewyrm/plugin-api';

import type { Measures } from '../measures/use-measures';
import type { Localize } from '../rule-engine/use-localize';
import { partsText, type TextPart, textPart } from './text-part';

const entryLink = /(?<!\\)\[((?:\\.|[^\\[\]])+)\]\(entry:([a-z0-9-]+:[a-z0-9-]+:[a-z0-9-]+)\)/g;

const unescaped = (label: string) => label.replace(/\\([\\[\]])/g, '$1');

export function linkedTextParts(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const match of text.matchAll(entryLink)) {
    if (match.index > end) {
      parts.push(textPart(text.slice(end, match.index)));
    }
    parts.push({ kind: 'entry', entryId: match[2]!, text: unescaped(match[1]!) });
    end = match.index + match[0].length;
  }
  if (end < text.length) {
    parts.push(textPart(text.slice(end)));
  }
  return parts;
}

export function noteParts(note: Explanation, localize: Localize, convert: Measures['text']): TextPart[] {
  return linkedTextParts(localize(note)).map((part) => ({ ...part, text: convert(part.text) }));
}

export function plainNote(
  note: Explanation | undefined,
  localize: Localize,
  convert: Measures['text'],
): string | undefined {
  return note && partsText(noteParts(note, localize, convert));
}
