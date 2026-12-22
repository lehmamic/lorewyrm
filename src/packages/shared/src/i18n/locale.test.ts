import { describe, expect, it } from 'vitest';

import { isLocale, Locale, localeNames, locales } from './locale';

describe('locale', () => {
  it('lists every locale with its own name', () => {
    expect([...locales].sort()).toEqual(Object.values(Locale).sort());
    expect(locales.map((locale) => localeNames[locale])).toEqual(['Deutsch', 'English']);
  });

  it.each([
    ['de', true],
    ['en', true],
    ['fr', false],
    ['toString', false],
    [null, false],
  ])('knows whether %s is supported', (value, expected) => {
    expect(isLocale(value)).toBe(expected);
  });
});
