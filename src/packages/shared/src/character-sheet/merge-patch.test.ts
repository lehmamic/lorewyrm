import { describe, expect, it } from 'vitest';

import type { CharacterPlay } from '@lorewyrm/plugin-api';

import { inversePatch, mergePatch, type PlayPatch } from './merge-patch';

const play: CharacterPlay = {
  used: { hitPoints: 4, rage: 1 },
  inventory: { rope: { name: 'Rope', quantity: 2 } },
  notes: 'Hurt',
};

describe('mergePatch', () => {
  it.each<[PlayPatch, CharacterPlay]>([
    [{ used: { hitPoints: 6, rage: null } }, { ...play, used: { hitPoints: 6 } }],
    [{ values: { gold: 3 } }, { ...play, values: { gold: 3 } }],
    [{ inventory: { rope: { quantity: 5 } } }, { ...play, inventory: { rope: { name: 'Rope', quantity: 5 } } }],
    [
      { inventory: { rope: null }, notes: null },
      { used: play.used, inventory: {} },
    ],
  ])('applies %j and takes it back', (patch, expected) => {
    const changed = mergePatch(play, patch);

    expect(changed).toEqual(expected);
    expect(mergePatch(changed, inversePatch(play, patch))).toMatchObject(play);
  });
});
