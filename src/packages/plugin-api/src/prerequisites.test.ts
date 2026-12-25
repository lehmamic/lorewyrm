import { describe, expect, it } from 'vitest';

import { meetsPrerequisite } from './prerequisites.ts';
import type { CharacterDraft, Prerequisite } from './v1/schema-types.ts';

const character: CharacterDraft = {
  systemId: 'x',
  level: 3,
  values: { str: 13 },
  choices: {},
  entries: [{ id: 'x:class:knight', children: [{ id: 'x:item:crest' }] }],
  additions: [{ id: 'x:tongue:heron' }],
};

describe('meetsPrerequisite', () => {
  it.each<[string, Prerequisite, boolean]>([
    ['a value at the minimum', { value: 'str', min: 13 }, true],
    ['a value below the minimum', { value: 'str', min: 14 }, false],
    ['a missing value', { value: 'dex', min: 0 }, false],
    ['the level', { value: 'level', min: 3 }, true],
    ['an owned entry', { has: 'x:class:knight' }, true],
    ['a child entry', { has: 'x:item:crest' }, true],
    ['an added entry', { has: 'x:tongue:heron' }, true],
    ['a missing entry', { has: 'x:item:map' }, false],
    ['not', { not: { has: 'x:item:map' } }, true],
    ['all', { all: [{ value: 'str', min: 1 }, { has: 'x:item:map' }] }, false],
    ['any', { any: [{ value: 'str', min: 1 }, { has: 'x:item:map' }] }, true],
  ])('evaluates %s', (_, prerequisite, expected) => {
    expect(meetsPrerequisite(prerequisite, character)).toBe(expected);
  });

  it('prefers a value named level over the level of the character', () => {
    expect(meetsPrerequisite({ value: 'level', min: 3 }, { ...character, values: { level: 1 } })).toBe(false);
  });
});
