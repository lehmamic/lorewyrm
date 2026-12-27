import type { CharacterPlay } from './v1/schema-types.ts';

export const noteLimits = {
  notes: 50_000,
  group: 20_000,
  storedTotal: 70_000,
} as const;

const shortEscapes = new Set(['\b', '\t', '\n', '\f', '\r', '\\']);
const longEscapes = new Set(['"', '&', "'", '+', '<', '>', '`']);

function unitLength(unit: string): number {
  if (shortEscapes.has(unit)) {
    return 2;
  }
  return unit < ' ' || unit > '~' || longEscapes.has(unit) ? 6 : 1;
}

// Why: the server stores the JSON of .NET, which escapes far more than JSON.stringify
function storedTextLength(text: string): number {
  let length = 2;
  for (let index = 0; index < text.length; index++) {
    length += unitLength(text[index]!);
  }
  return length;
}

export function storedNotesLength({ notes, noteGroups }: Pick<CharacterPlay, 'notes' | 'noteGroups'>): number {
  const groups = noteGroups && Object.entries(noteGroups);
  const groupsLength = groups
    ? groups.reduce((sum, [id, text]) => sum + storedTextLength(id) + 1 + storedTextLength(text), 2) +
      Math.max(groups.length - 1, 0)
    : 0;
  return (notes === undefined ? 0 : storedTextLength(notes)) + groupsLength;
}
