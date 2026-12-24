import { describe, expect, it } from 'vitest';

import { byEntryId } from './by-entry-id';

describe('byEntryId', () => {
  it('finds an entry by its id and by every id it replaced', () => {
    const lamp = { id: 'lamp', replacedIds: ['candle', 'torch'] };

    const index = byEntryId([lamp], (entry) => entry);

    expect(['lamp', 'candle', 'torch'].map((id) => index.get(id))).toEqual([lamp, lamp, lamp]);
  });

  it('lets an entry keep its own id when another one claims it', () => {
    const candle = { id: 'candle' };
    const lamp = { id: 'lamp', replacedIds: ['candle'] };

    expect(byEntryId([candle, lamp], (entry) => entry).get('candle')).toBe(candle);
    expect(byEntryId([lamp, candle], (entry) => entry).get('candle')).toBe(candle);
  });
});
