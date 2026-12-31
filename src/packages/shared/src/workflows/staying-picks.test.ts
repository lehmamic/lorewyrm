import { describe, expect, it } from 'vitest';

import type { Choice, Workflow } from '@lorewyrm/plugin-api';

import { stayingPicks } from './staying-picks';

const key = 'demo:feat:deft#skills';
const levelUp: Workflow = { id: 'level-up', kind: 'advance', label: { en: 'Level up' }, steps: [] };
const kept = { [key]: { entries: ['lore', 'stealth'] } };
const pick = (count: number, more: object = {}): { key: string; choice: Choice } => ({
  key,
  choice: { id: 'skills', type: 'pick', count, from: { types: ['skill'] }, ...more },
});

describe('stayingPicks', () => {
  it('keeps the earlier picks of a choice that asks for more', () => {
    expect(stayingPicks(pick(4), levelUp, kept, undefined)).toEqual(['lore', 'stealth']);
  });

  it('keeps nothing where the level-up offers a swap', () => {
    expect(stayingPicks(pick(4, { changes: [{ at: 'level-up' }] }), levelUp, kept, undefined)).toEqual([]);
  });

  it('keeps nothing in a choice that asks for no more than before', () => {
    expect(stayingPicks(pick(2), levelUp, kept, undefined)).toEqual([]);
  });

  it('keeps nothing outside a level-up', () => {
    expect(stayingPicks(pick(4), { ...levelUp, kind: 'create' }, kept, undefined)).toEqual([]);
  });

  it('lets go what the plugin closes, because a swap took it away', () => {
    const states = { [key]: { limits: [{ options: ['lore'], max: 0, sparesKept: false, reason: 'Gone.' }] } };

    expect(stayingPicks(pick(4), levelUp, kept, states)).toEqual(['stealth']);
  });
});
