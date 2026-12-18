import { describe, expect, it } from 'vitest';

import { isChanged, parseStatblockData, resetValue, resolveDraft, setValue } from './statblock-data';

const standalone = { own: { ac: 12, type: 'Humanoid' }, base: null };
const unique = { own: { cr: '2' }, base: { ac: 14, cr: '1/4', abilities: { str: { score: 10 } }, traits: 'Loyal.' } };

describe('stat block draft', () => {
  it('reads broken data as empty', () => {
    expect(parseStatblockData('{')).toEqual({});
    expect(parseStatblockData('[]')).toEqual({});
  });

  it('drops empty values without a base', () => {
    expect(setValue(standalone, 'type', '').own).toEqual({ ac: 12 });
    expect(setValue(standalone, 'ac', null).own).toEqual({ type: 'Humanoid' });
  });

  it('puts the own values on top of the base', () => {
    expect(resolveDraft(unique)).toEqual({ ...unique.base, cr: '2' });
    expect(isChanged(unique, 'cr')).toBe(true);
    expect(isChanged(unique, 'ac')).toBe(false);
    expect(isChanged(standalone, 'ac')).toBe(false);
  });

  it('keeps only what differs from the base', () => {
    expect(setValue(unique, 'cr', '1/4').own).toEqual({});
    expect(setValue(unique, 'abilities', { str: { score: 10 } }).own).toEqual({ cr: '2' });
    expect(setValue(unique, 'ac', 15).own).toEqual({ cr: '2', ac: 15 });
    expect(resetValue(unique, 'cr').own).toEqual({});
  });

  it('ignores the order of marks and rows', () => {
    const stealth = { id: 'stealth', bonus: 6 };
    const perception = { id: 'perception', bonus: 4 };
    const draft = { own: {}, base: { saves: ['dex', 'wis'], skills: [stealth, perception] } };

    expect(setValue(draft, 'saves', ['wis', 'dex']).own).toEqual({});
    expect(setValue(draft, 'skills', [perception, { bonus: 6, id: 'stealth' }]).own).toEqual({});
    expect(setValue(draft, 'saves', ['wis']).own).toEqual({ saves: ['wis'] });
    expect(setValue(draft, 'skills', [perception, { ...stealth, bonus: 7 }]).own).toHaveProperty('skills');
  });

  it('can empty a text of the base but falls back to its number', () => {
    expect(resolveDraft(setValue(unique, 'traits', '')).traits).toBe('');
    expect(resolveDraft(setValue({ ...unique, own: { ac: 15 } }, 'ac', null)).ac).toBe(14);
  });
});
