import { describe, expect, it } from 'vitest';

import type { Entry, EntryTypeDefinition, Locale } from '@lorewyrm/plugin-api';

import { entryTypeWarnings } from './entry-type-warnings.ts';

const manifest = { languages: ['en', 'de'] as Locale[] };
const entry = (type: string): Entry => ({ id: `demo:${type}:one`, type, name: { en: 'One' } });
const named = (type: string): EntryTypeDefinition => ({
  type,
  name: { en: 'Name', de: 'Name' },
  plural: { en: 'Names', de: 'Namen' },
});

describe('entryTypeWarnings', () => {
  it('is silent when every type of the entries is named in every language', () => {
    const pack = { entryTypes: [named('song'), named('choir')] };

    expect(entryTypeWarnings({ manifest, pack }, [entry('song')])).toEqual([]);
  });

  it('names the types of the entries that the plugin does not declare, each once', () => {
    const [warning, ...rest] = entryTypeWarnings({ manifest, pack: { entryTypes: [named('song')] } }, [
      entry('weather-sign'),
      entry('choir'),
      entry('weather-sign'),
      entry('song'),
    ]);

    expect(warning).toContain('2 entry types have no name (choir, weather-sign)');
    expect(rest).toEqual([]);
  });

  it('names at most five types', () => {
    const entries = ['a', 'b', 'c', 'd', 'e', 'f'].map(entry);

    expect(entryTypeWarnings({ manifest, pack: {} }, entries)[0]).toContain(
      '6 entry types have no name (a, b, c, d, e, …)',
    );
  });

  it('names a declared type whose name or plural lacks a language of the manifest', () => {
    const pack = { entryTypes: [{ ...named('song'), plural: { en: 'Songs' } }, named('choir')] };

    expect(entryTypeWarnings({ manifest, pack }, [])).toEqual([
      expect.stringContaining('1 entry type has no name or plural in a language of the plugin (song: de)') as string,
    ]);
  });
});
