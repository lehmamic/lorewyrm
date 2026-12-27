import { describe, expect, it } from 'vitest';

import type { Entry } from '@lorewyrm/plugin-api';

import { packFormsOf } from './compendium-targets';

const entry: Entry = {
  id: 'demo:trait:hooked',
  type: 'trait',
  name: { en: 'Hooked' },
  wordForms: { de: ['Widerhakens'] },
  listForms: { en: ['Hook'] },
  sources: [{ source: 'rules' }],
};

describe('packFormsOf', () => {
  it.each([
    ['de', ['Widerhakens'], undefined],
    ['de-CH', ['Widerhakens'], undefined],
    ['en', undefined, ['Hook']],
    ['fr', undefined, undefined],
  ])('takes the forms of the language %s without a fallback', (locale, wordForms, listForms) => {
    expect(packFormsOf(entry, locale)).toEqual({ wordForms, listForms });
  });

  it('takes only the forms of the variant that is read', () => {
    const variant = { source: 'rules', description: { en: 'Open text.' }, listForms: { en: ['Barb'] } };

    expect(packFormsOf({ ...entry, variants: [variant] }, 'en')).toEqual({ listForms: ['Barb'] });
  });
});
