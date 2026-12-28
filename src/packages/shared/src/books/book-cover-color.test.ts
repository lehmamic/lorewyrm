import { describe, expect, it } from 'vitest';

import { CoverColor } from '@lorewyrm/design-system';

import { bookCoverColor } from './book-cover-color';

describe('bookCoverColor', () => {
  it('gives a book the same color on every device and after every release', () => {
    expect(bookCoverColor('dnd-2024:sample-book')).toBe(CoverColor.Indigo);
    expect(bookCoverColor('dnd-2024:sample-srd')).toBe(CoverColor.Teal);
  });

  it('spreads many books over all colors', () => {
    const colors = new Set(Array.from({ length: 60 }, (_, index) => bookCoverColor(`demo:book-${index}`)));

    expect(colors.size).toBe(Object.keys(CoverColor).length);
  });
});
