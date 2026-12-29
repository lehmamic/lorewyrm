import { describe, expect, it } from 'vitest';

import { describeLanguage, languageOfLocale, parseLanguage } from './language.ts';

describe('the language of an import', () => {
  it('takes a supported code and refuses every other one', () => {
    expect([parseLanguage('de'), parseLanguage('en')]).toEqual(['de', 'en']);
    for (const code of ['fr', 'DE', 'de-CH', '']) {
      expect(() => parseLanguage(code)).toThrow(`The language "${code}" is not supported. Use --language de or en.`);
    }
  });

  it('follows the language of the user, else English', () => {
    expect(['de', 'de-CH', 'en-GB', 'fr-CH', null].map(languageOfLocale)).toEqual(['de', 'de', 'en', 'en', 'en']);
  });

  it('is named in the output', () => {
    expect(describeLanguage('de')).toBe('German (de)');
  });
});
