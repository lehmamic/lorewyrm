import { describe, expect, it } from 'vitest';

import { Locale } from '../i18n/locale';
import { articleFixture } from '../test/api-fixtures';
import type { ArticleData } from './article-data';
import { type ArticleDraft, articleDraftOf, articleInputOf, newArticleDraft, textShapeOf } from './article-draft';
import { type ArticleTextDraft, emptyText, languageWithoutName } from './article-texts';

const textWith = (patch: Partial<ArticleTextDraft>) => ({ ...emptyText(), ...patch });

function draftWith(texts: Partial<ArticleDraft['texts']>, category = 'PERSON'): ArticleDraft {
  const draft = newArticleDraft(category, null);

  return { ...draft, npc: null, texts: { ...draft.texts, ...texts } };
}

const de = textWith({ name: 'Zollhaus', content: 'Alt.', role: 'Zöllner', aliases: ['Maut'] });
const en = textWith({ name: 'Toll House', content: 'Old.' });
const saved = draftWith({ de, en });

const inputOf = (draft: ArticleDraft, selected = Locale.German, former = saved) =>
  articleInputOf(draft, former, selected, false);

describe('articleInputOf', () => {
  it('writes one changed language by the fields of the article', () => {
    const input = inputOf(draftWith({ de, en: { ...en, content: 'New.' } }));

    expect(input).toMatchObject({ language: 'en', name: 'Toll House', content: 'New.', otherTexts: null, role: null });
  });

  it('sends the shown text unchanged when only shared fields changed', () => {
    const input = inputOf({ ...saved, parentId: 'harbour' });

    expect(input).toMatchObject({ language: 'de', name: 'Zollhaus', otherTexts: null, role: null });
  });

  it('sends the text there is when the chosen language has none', () => {
    const only = draftWith({ en });

    expect(articleInputOf(only, only, Locale.German, false)).toMatchObject({ language: 'en', otherTexts: null });
  });

  it('sends every text when two languages changed, the chosen one in the fields', () => {
    const input = inputOf(
      draftWith({ de: { ...de, content: 'Neu.' }, en: { ...en, content: 'New.' } }),
      Locale.English,
    );

    expect(input).toMatchObject({ language: 'en', content: 'New.' });
    expect(input.otherTexts).toEqual([
      {
        language: 'de',
        name: 'Zollhaus',
        aliases: null,
        summary: null,
        content: 'Neu.',
        role: null,
        npc: null,
      },
    ]);
  });

  it('removes a language by leaving it out, also when its fields were emptied by hand', () => {
    const input = inputOf(draftWith({ de, en: emptyText() }), Locale.English);

    expect(input).toMatchObject({ language: 'de', name: 'Zollhaus', otherTexts: [] });
  });

  it('adds a language without touching the others', () => {
    const former = draftWith({ de });

    expect(inputOf(draftWith({ de, en }), Locale.German, former)).toMatchObject({
      language: 'en',
      otherTexts: null,
    });
  });

  it('moves a text with its role and aliases to another language', () => {
    const former = draftWith({ de });

    expect(inputOf(draftWith({ en: de }), Locale.English, former)).toMatchObject({
      language: 'en',
      role: 'Zöllner',
      aliases: ['Maut'],
      otherTexts: [],
    });
  });

  it('sends a role only when it changed, an emptied one too', () => {
    const changed = inputOf(draftWith({ de: { ...de, role: '' }, en: { ...en, role: 'Toll keeper' } }));

    expect(changed.role).toBe('');
    expect(changed.otherTexts?.[0]?.role).toBe('Toll keeper');
  });

  it('writes the NPC texts and secrets of each language', () => {
    const former = { ...saved, npc: { statblock: null, loot: [] } };
    const draft = {
      ...former,
      texts: {
        de: { ...de, npc: { ...de.npc, secret: 'Er lügt.' } },
        en: { ...en, npc: { ...en.npc, secret: 'He lies.' } },
      },
    };
    const input = articleInputOf(draft, former, Locale.German, true);

    expect(input.npc).toMatchObject({ secret: 'Er lügt.', background: null });
    expect(input.otherTexts?.[0]?.npc).toMatchObject({ secret: 'He lies.' });
  });
});

describe('languageWithoutName', () => {
  const shape = textShapeOf(saved, false);

  it('names the language with content and no name, also when another one is chosen', () => {
    const draft = draftWith({ de, en: textWith({ summary: 'A toll.' }) });

    expect(languageWithoutName(draft.texts, shape, Locale.German)).toBe('en');
  });

  it('asks for the chosen name when no language has any text', () => {
    expect(languageWithoutName(draftWith({}).texts, shape, Locale.English)).toBe('en');
  });

  it('does not count a role the form does not show', () => {
    const draft = draftWith({ de, en: textWith({ role: 'Keeper' }) }, 'BUILDING');

    expect(languageWithoutName(draft.texts, textShapeOf(draft, false), Locale.German)).toBeNull();
  });
});

describe('articleDraftOf', () => {
  const loaded = (overrides: Record<string, unknown>) => articleFixture(overrides) as unknown as ArticleData;

  it('edits the shown text in its language when the texts are not loaded', () => {
    const draft = articleDraftOf(loaded({ name: 'Zollhaus', language: 'de', languages: ['de'] }), [], Locale.English);

    expect(draft.texts.de.name).toBe('Zollhaus');
    expect(draft.texts.en).toEqual(emptyText());
  });

  it('keeps a language it cannot edit in mind, without a text for it', () => {
    const article = loaded({
      language: 'fr',
      languages: ['fr'],
      texts: [{ language: 'fr', name: 'Péage', aliases: [] }],
    });
    const draft = articleDraftOf(article, [], Locale.German);

    expect(draft.foreignLanguages).toEqual(['fr']);
    expect(Object.keys(draft.texts).sort()).toEqual(['de', 'en']);
    expect(draft.texts.de).toEqual(emptyText());
  });
});
