import { describe, expect, it } from 'vitest';

import { changedDetails, detailsOf } from './changed-details';

describe('changedDetails', () => {
  it('names only the changed fields and removes emptied ones', () => {
    const before = { faith: 'Tide', creed: 'stone', ideals: 'One\n\nTwo' };
    const draft = { faith: 'Tide', creed: '  ', ideals: 'One\n\nTwo\n', flaws: '' };

    expect(changedDetails(before, draft)).toEqual([
      { fieldId: 'creed', text: null },
      { fieldId: 'ideals', text: 'One\n\nTwo\n' },
    ]);
  });

  it('reads only the texts of a character', () => {
    expect(detailsOf({ data: { details: { faith: 'Tide', age: 3 } } })).toEqual({ faith: 'Tide' });
    expect(detailsOf(null)).toEqual({});
  });
});
