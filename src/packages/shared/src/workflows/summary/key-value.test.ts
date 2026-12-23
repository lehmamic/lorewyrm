import { describe, expect, it } from 'vitest';

import type { CharacterDraft, DerivedStats, LocalizedText } from '@lorewyrm/plugin-api';

import { keyValue } from './key-value';

const german = (text: LocalizedText) => text.de ?? text.en;
const character: CharacterDraft = { systemId: 'test', level: 3, values: { luck: 7 }, choices: {}, entries: [] };
const stats: DerivedStats = {
  values: { dice: 1, health: 2, might: 8, mightModifier: -1, guard: 13 },
  resources: { dice: { max: 3 }, health: { max: 24 } },
  texts: { dice: { en: '3d8', de: '3W8' } },
};
const read = (key: string) => keyValue(key, character, stats, german);

describe('keyValue', () => {
  it('prefers the localized text, then the maximum of the resource, then the value', () => {
    expect(read('dice')).toEqual({ text: '3W8' });
    expect(read('health')).toEqual({ text: '24', isMaximum: true });
    expect(read('guard')).toEqual({ text: '13' });
    expect(read('luck')).toEqual({ text: '7' });
  });

  it('adds the signed modifier', () => {
    expect(read('might')).toEqual({ text: '8', modifier: '−1' });
  });

  it('takes the level from the character', () => {
    expect(read('level')).toEqual({ text: '3' });
  });

  it('has no text for a value nobody knows', () => {
    expect(read('unknown')).toEqual({ text: null });
  });
});
