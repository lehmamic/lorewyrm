import { describe, expect, it } from 'vitest';

import type { Entry, PluginPack } from '@lorewyrm/plugin-api';

import { createLocalRuleEntries, type LocalEntries } from './create-local-rule-entries';

const pack: PluginPack = {
  entries: [
    { id: 'demo:class:guard', type: 'class', name: { en: 'Guard' } },
    { id: 'demo:class:hermit', type: 'class', name: { en: 'Hermit' } },
  ],
};

function entry(id: Entry['id'], rest: Partial<Entry> = {}): Entry {
  return { id, type: id.split(':')[1]!, name: { en: id }, ...rest };
}

function entriesOf(compendium: LocalEntries[], locale: 'en' | 'de' = 'en') {
  return createLocalRuleEntries({ pack, compendium, locale });
}

describe('createLocalRuleEntries', () => {
  it('takes the text of the language, else of the original language, else English', async () => {
    const entries = entriesOf(
      [
        {
          originalLanguage: 'fr',
          entries: [
            entry('demo:class:both', { name: { en: 'Both', de: 'Beide' }, description: { en: 'Text', de: ' ' } }),
            entry('demo:class:french', { name: { en: 'French', fr: 'Français' } }),
          ],
        },
      ],
      'de',
    );

    const found = await entries.resolve(['demo:class:both', 'demo:class:french']);

    expect(found['demo:class:both']).toMatchObject({ name: { de: 'Beide' }, description: { de: 'Text' } });
    expect(found['demo:class:french']).toMatchObject({ name: { de: 'Français' } });
  });

  it('gives a variant without a summary none, not the one of the entry', async () => {
    const entries = entriesOf([
      {
        originalLanguage: 'en',
        entries: [
          entry('demo:class:open', {
            summary: { en: 'Book short text' },
            sources: [{ source: 'open-rules' }],
            variants: [{ source: 'open-rules', description: { en: 'Open text' } }],
          }),
        ],
      },
    ]);

    const found = await entries.resolve(['demo:class:open']);

    expect(found['demo:class:open']!.summary).toBeUndefined();
  });

  it('takes the variant of the primary source', async () => {
    const entries = entriesOf([
      {
        originalLanguage: 'en',
        entries: [
          entry('demo:class:open', {
            name: { en: 'Book name' },
            sources: [{ source: 'open-rules' }],
            variants: [{ source: 'open-rules', name: { en: 'Open name' }, description: { en: 'Open text' } }],
          }),
        ],
      },
    ]);

    const found = await entries.resolve(['demo:class:open']);

    expect(found['demo:class:open']).toMatchObject({ name: { en: 'Open name' }, description: { en: 'Open text' } });
  });

  it('answers a former id that no entry has any more, and keeps one that still exists', async () => {
    const entries = entriesOf([
      {
        originalLanguage: 'en',
        entries: [entry('demo:class:sentinel', { replaces: ['demo:class:warden', 'demo:class:hermit'] })],
      },
    ]);

    const found = await entries.resolve(['demo:class:warden', 'demo:class:hermit']);

    expect(found['demo:class:warden']?.id).toBe('demo:class:sentinel');
    expect(found['demo:class:hermit']?.id).toBe('demo:class:hermit');
  });

  it('offers a compendium entry instead of the pack entry, a later pack wins', async () => {
    const entries = entriesOf([
      { originalLanguage: 'en', entries: [entry('demo:class:guard', { name: { en: 'First' } })] },
      { originalLanguage: 'en', entries: [entry('demo:class:guard', { name: { en: 'Second' } })] },
    ]);

    const offered = await entries.search({ types: ['class'] });

    expect(offered.map((item) => item.entry.name.en).sort()).toEqual(['Hermit', 'Second']);
  });

  it('filters by tags', async () => {
    const entries = entriesOf([
      { originalLanguage: 'en', entries: [entry('demo:class:ranger', { tags: ['wild'] }), entry('demo:class:clerk')] },
    ]);

    const offered = await entries.search({ types: ['class'], tags: ['wild'] });

    expect(offered.map((item) => item.entry.id)).toEqual(['demo:class:ranger']);
  });
});
