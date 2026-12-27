import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { noteLimits, storedNotesLength } from './note-limits.ts';
import type { CharacterPlay } from './v1/schema-types.ts';

const read = (path: string): unknown => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

// The .NET test CharacterNoteLimitTests reads the same file
const { limits, cases } = read('../fixtures/note-length-cases.json') as {
  limits: typeof noteLimits;
  cases: { name: string; play: CharacterPlay; storedLength: number }[];
};

type Text = { maxLength: number };

const schema = read('../schema/v1/system-api.schema.json') as {
  $defs: { CharacterPlay: { properties: { notes: Text; noteGroups: { additionalProperties: Text } } } };
};

describe('note limits', () => {
  it('are those of the schema and of the server', () => {
    const { notes, noteGroups } = schema.$defs.CharacterPlay.properties;

    expect([noteLimits.notes, noteLimits.group]).toEqual([notes.maxLength, noteGroups.additionalProperties.maxLength]);
    expect(noteLimits).toEqual(limits);
  });

  it.each(cases)('counts $name as the server stores it', ({ play, storedLength }) => {
    expect(storedNotesLength(play)).toBe(storedLength);
  });
});
