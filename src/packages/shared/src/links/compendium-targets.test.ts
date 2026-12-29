import { describe, expect, it } from 'vitest';

import type { Entry } from '@lorewyrm/plugin-api';

import { packTextsOf } from './compendium-targets';

const entry: Entry = {
  id: 'demo:trait:hooked',
  type: 'trait',
  name: { en: 'Hooked' },
  wordForms: { de: ['Widerhakens'] },
  listForms: { en: ['Hook'] },
  sources: [{ source: 'rules' }],
};

describe('packTextsOf', () => {
  it('gives every language that has a name or forms, without a fallback', () => {
    expect(packTextsOf(entry.name, entry)).toEqual([
      { language: 'en', name: 'Hooked', listForms: ['Hook'] },
      { language: 'de', name: null, wordForms: ['Widerhakens'] },
    ]);
  });

  it('takes only the forms of the variant that is read', () => {
    const variant = { source: 'rules', description: { en: 'Open text.' }, listForms: { en: ['Barb'] } };

    expect(packTextsOf(entry.name, { ...entry, variants: [variant] })).toEqual([
      { language: 'en', name: 'Hooked', listForms: ['Barb'] },
    ]);
  });
});
