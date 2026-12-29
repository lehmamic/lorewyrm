import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { CharacterDraft, Entry, Workflow } from '@lorewyrm/plugin-api';
import { repositoryRoot } from '@lorewyrm/plugin-api/testing/repository';

import { characterEntryIds, openChoices, traceEntries } from './character-entries';
import { packFind } from './pack-find';

type TraceCase = {
  name: string;
  entries: Entry[];
  workflows?: Workflow[];
  character: CharacterDraft;
  expected: { id: string; level: number }[];
  openChoices?: string[];
};

const cases = JSON.parse(
  readFileSync(join(repositoryRoot, 'src/packages/plugin-api/fixtures/trace-cases.json'), 'utf8'),
) as TraceCase[];

describe('the entries of a character with the levels its pack declares', () => {
  it.each(cases)('$name', ({ entries, workflows, character, expected, openChoices: open }) => {
    const find = packFind((id) => entries.find((entry) => entry.id === id || entry.replaces?.includes(id)) ?? null, {
      workflows,
    });

    expect(traceEntries(character, find).map(({ id, level }) => ({ id, level }))).toEqual(
      expected.map(({ id, level }) => ({ id, level })),
    );
    expect(characterEntryIds(character, find)).toEqual(expected.map(({ id }) => id));
    if (open) {
      expect(openChoices(character, find).map(({ key }) => key)).toEqual(open);
    }
  });
});
