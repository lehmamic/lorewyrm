import { describe, expect, it } from 'vitest';

import { changesOf } from './helpers.ts';
import type { Choice } from './v1/schema-types.ts';

const pick = { id: 'style', type: 'pick', count: 1, options: [{ id: 'oar' }] } satisfies Choice;

describe('changesOf', () => {
  it('reads changeAt as occasions without amount and feature', () => {
    expect(changesOf({ ...pick, changeAt: ['breather', 'night'] })).toEqual([{ at: 'breather' }, { at: 'night' }]);
  });

  it('keeps the occasions of changes', () => {
    const changes = [{ at: 'night', count: 1, feature: 'x:feature:calls' }, { at: 'grow' }];

    expect(changesOf({ ...pick, changes })).toEqual(changes);
  });

  it('is empty for a fixed choice and for another type', () => {
    expect(changesOf(pick)).toEqual([]);
    expect(changesOf({ id: 'cast', type: 'roll', dice: '1d6', targets: ['might'] })).toEqual([]);
  });
});
