import { describe, expect, it } from 'vitest';

import type { Choice, Workflow } from '@lorewyrm/plugin-api';

import { lockedPicksOf, missingLockedPicks } from './locked-picks';

const key = 'demo:feat:deft#skills';
const levelUp: Workflow = { id: 'level-up', kind: 'advance', label: { en: 'Level up' }, steps: [] };
const kept = { [key]: { entries: ['lore', 'stealth'] } };
const pick = (count: number, more: object = {}): { key: string; choice: Choice } => ({
  key,
  choice: { id: 'skills', type: 'pick', count, from: { types: ['skill'] }, ...more },
});

describe('lockedPicksOf', () => {
  it('keeps the earlier picks of a choice that asks for more', () => {
    expect(lockedPicksOf(pick(4), levelUp, kept, undefined)).toEqual(['lore', 'stealth']);
  });

  it('keeps nothing where the level-up offers a swap', () => {
    expect(lockedPicksOf(pick(4, { changes: [{ at: 'level-up' }] }), levelUp, kept, undefined)).toEqual([]);
  });

  it('keeps nothing in a choice that asks for no more than before', () => {
    expect(lockedPicksOf(pick(2), levelUp, kept, undefined)).toEqual([]);
  });

  it('keeps nothing outside a level-up', () => {
    expect(lockedPicksOf(pick(4), { ...levelUp, kind: 'create' }, kept, undefined)).toEqual([]);
  });

  it('lets go what the plugin closes, because a swap took it away', () => {
    const states = { [key]: { limits: [{ options: ['lore'], max: 0, sparesKept: false, reason: 'Gone.' }] } };

    expect(lockedPicksOf(pick(4), levelUp, kept, states)).toEqual(['stealth']);
  });
});

describe('missingLockedPicks', () => {
  const missing = (picks: string[], states = {}) =>
    missingLockedPicks([pick(3)], levelUp, { [key]: { entries: picks } }, kept, states);

  it('puts an earlier pick back and drops the new one that no longer fits', () => {
    expect(missing(['stealth', 'nature', 'medicine'])).toEqual({ [key]: { entries: ['lore', 'stealth', 'nature'] } });
  });

  it('changes nothing while all earlier picks are there', () => {
    expect(missing(['nature', 'stealth', 'lore'])).toEqual({});
  });

  it('leaves a pick away that a swap took', () => {
    const states = { [key]: { limits: [{ options: ['lore'], max: 0, sparesKept: false, reason: 'Gone.' }] } };

    expect(missing(['stealth', 'nature'], states)).toEqual({});
  });

  it('leaves an answer that moved here because one of several picks went', () => {
    const aim = 'demo:feat:sharp#aim';
    const before = {
      feats: { entries: ['demo:feat:sharp', 'demo:feat:sharp'] },
      [aim]: { entries: ['lore'] },
      [`${aim}@2`]: { entries: ['stealth'] },
    };
    const now = { feats: { entries: ['demo:feat:sharp'] }, [aim]: { entries: ['stealth'] } };

    expect(missingLockedPicks([{ ...pick(2), key: aim }], levelUp, now, before, undefined)).toEqual({});
  });
});
