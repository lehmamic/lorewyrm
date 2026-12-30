import { describe, expect, it } from 'vitest';

import { unitPlaces } from './entry-details-units';

const row = (unit: string | undefined, value = 'Cover: +2') => ({
  unit,
  details: { hints: [{ id: 'cover', label: null, value, isTermList: false }] },
});

describe('unitPlaces', () => {
  it('joins neighbours of the same unit', () => {
    const rows = [row('cap'), row('cap'), row('cap'), row('coat'), row(undefined), row(undefined)];

    expect(unitPlaces(rows).map(({ place }) => place)).toEqual([
      'first',
      'middle',
      'last',
      'single',
      'single',
      'single',
    ]);
  });

  it('leaves out equal notes after the first visible row of a unit', () => {
    const rows = [row('cap'), row('cap'), row('cap', 'Cover: +1'), row('coat'), row(undefined), row(undefined)];

    expect(unitPlaces(rows).map(({ repeatsHints }) => repeatsHints)).toEqual([false, true, false, false, false, false]);
  });
});
