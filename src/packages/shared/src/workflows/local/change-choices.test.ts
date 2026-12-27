import { describe, expect, it } from 'vitest';

import type { CharacterDraft } from '@lorewyrm/plugin-api';

import { changeChoicesOf } from './change-choices';

const made = (choices: Record<string, string>): CharacterDraft => ({
  systemId: 'lantern-guild',
  values: {},
  entries: [],
  choices: Object.fromEntries(Object.entries(choices).map(([key, option]) => [key, { options: [option] }])),
});

const optionOf = (character: CharacterDraft, key: string) => character.choices[key]?.options?.[0];

// colour=blue offers shade, shade=dark offers trim, stray is never offered.
const offered = (character: CharacterDraft) =>
  Promise.resolve(
    new Set([
      'colour',
      ...(optionOf(character, 'colour') === 'blue' ? ['shade'] : []),
      ...(optionOf(character, 'shade') === 'dark' ? ['trim'] : []),
    ]),
  );

describe('a change of choices without a server', () => {
  const character = made({ colour: 'blue', shade: 'dark', trim: 'gold', stray: 'x' });

  it('removes what the change closes, and what that closes in turn', async () => {
    const changed = await changeChoicesOf(character, [{ key: 'colour', selection: { options: ['green'] } }], offered);

    expect(changed).toEqual(made({ colour: 'green', stray: 'x' }));
  });

  it('keeps what stays offered, and takes a removed selection', async () => {
    const changed = await changeChoicesOf(character, [{ key: 'trim', selection: null }], offered);

    expect(changed).toEqual(made({ colour: 'blue', shade: 'dark', stray: 'x' }));
  });
});
