import { describe, expect, it } from 'vitest';

import { readSideToolWidth, sideToolWidth } from './panel-storage';

describe('width of the tool panel', () => {
  it('takes a stored width inside the limits', () => {
    expect(readSideToolWidth('512', sideToolWidth)).toBe(512);
  });

  it('is 480 by default and keeps a stored width of before', () => {
    expect(sideToolWidth.initial).toBe(480);
    expect(readSideToolWidth('400', sideToolWidth)).toBe(400);
  });

  it.each([null, '', 'wide', '10', '5000'])('starts with the default for %j', (stored) => {
    expect(readSideToolWidth(stored, sideToolWidth)).toBe(sideToolWidth.initial);
  });
});
