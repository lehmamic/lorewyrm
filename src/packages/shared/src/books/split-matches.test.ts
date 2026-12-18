import { describe, expect, it } from 'vitest';

import { splitMatches } from './split-matches';

describe('splitMatches', () => {
  it('marks every match regardless of the case', () => {
    expect(splitMatches('Fire and fire.', 'fire')).toEqual([
      { text: 'Fire', isMatch: true },
      { text: ' and ', isMatch: false },
      { text: 'fire', isMatch: true },
      { text: '.', isMatch: false },
    ]);
  });

  it('returns the text without a match', () => {
    expect(splitMatches('Water', 'fire')).toEqual([{ text: 'Water', isMatch: false }]);
    expect(splitMatches('Water', ' ')).toEqual([{ text: 'Water', isMatch: false }]);
  });
});
