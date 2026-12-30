import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { Locale } from '../i18n/locale';
import { Providers } from '../test/render-app';
import { type EntryContentSource, useEntryContent } from './use-entry-content';

const label = (en: string) => ({ en, de: `${en} (de)` });

async function contentOf(source: Partial<EntryContentSource>, locale: Locale = Locale.English) {
  const { result } = renderHook(() => useEntryContent(), {
    wrapper: ({ children }: { children: ReactNode }) => <Providers locale={locale}>{children}</Providers>,
  });
  await waitFor(() => expect(result.current).toBeTypeOf('function'));
  return result.current({ type: 'gadget', description: null, data: null, view: null, facets: [], ...source });
}

const facets = [{ label: 'Kind', values: ['Tool', 'Toy'] }];
const cardView = JSON.stringify({
  subtitle: { path: 'maker' },
  facts: [
    { id: 'reach', label: label('Reach'), path: 'reach' },
    { id: 'rank', label: label('Rank'), path: 'rank', listOnly: true },
  ],
  badges: [
    { id: 'loud', label: label('Loud'), path: 'loud' },
    { id: 'heavy', label: label('Heavy'), path: 'heavy', listOnly: true },
  ],
});
const cardData = JSON.stringify({ maker: 'Tinker', reach: '60 feet', rank: 2, loud: true, heavy: true });

describe('useEntryContent', () => {
  it('shows any type with a view as a card, its facets first', async () => {
    expect(await contentOf({ view: cardView, data: cardData, facets, description: 'It hums.' })).toEqual({
      kind: 'card',
      subtitle: 'Tinker',
      facts: [
        { label: 'Kind', value: 'Tool, Toy' },
        { label: 'Reach', value: '60 feet' },
      ],
      badges: [{ id: 'loud', label: 'Loud' }],
      body: 'It hums.',
    });
  });

  it('localizes labels and converts the measures of the values', async () => {
    const content = await contentOf({ view: cardView, data: cardData, language: 'en' }, Locale.German);

    expect(content.facts).toEqual([{ label: 'Reach (de)', value: '18 meters' }]);
  });

  it('never converts a price, whatever the plugin names its currency', async () => {
    const view = JSON.stringify({
      facts: [
        {
          id: 'price',
          label: label('Price'),
          path: 'price',
          format: 'price',
          currencies: [{ key: 'm', label: label('m') }],
        },
      ],
    });
    const data = JSON.stringify({ price: { amount: 75, currency: 'm' } });

    const content = await contentOf({ view, data, language: 'de' });

    expect(content.facts).toEqual([{ label: 'Price', value: '75 m' }]);
  });

  it('prefers the head of the description', async () => {
    const description = 'Fine tool\n\n**Reach:** 5 feet\n\nIt hums.';

    expect(await contentOf({ view: cardView, data: cardData, facets, description })).toMatchObject({
      subtitle: 'Fine tool',
      facts: [{ label: 'Reach', value: '5 feet' }],
      badges: [{ id: 'loud' }],
      body: 'It hums.',
    });
  });

  it('shows a view with scores as a stat block without facets', async () => {
    const view = JSON.stringify({
      facts: [{ id: 'armor', label: label('Armor'), path: 'armor' }],
      scores: [{ id: 'body', label: label('Body'), score: 'body' }],
    });

    expect(await contentOf({ view, data: '{"armor":3,"body":5}', facets })).toEqual({
      kind: 'statblock',
      subtitle: null,
      facts: [{ label: 'Armor', value: '3' }],
      badges: [],
      abilities: [{ key: 'body', label: 'Body', score: 5, modifier: null, save: null }],
      body: '',
    });
  });

  it.each([null, '{', '[]', '"text"'])('shows the facets when the data is %j', async (data) => {
    expect(await contentOf({ type: 'spell', view: cardView, data, facets })).toEqual({
      kind: 'other',
      subtitle: null,
      facts: [{ label: 'Kind', value: 'Tool, Toy' }],
      body: '',
    });
  });

  it('shows the facets when a view finds nothing in the data', async () => {
    const view = JSON.stringify({
      facts: [{ id: 'armorClass', label: label('Armor class'), path: 'armor.value' }],
      scores: [{ id: 'str', label: label('Strength'), score: 'abilities.str.score' }],
    });

    expect(await contentOf({ type: 'monster', view, data: '{"creatureType":"beast","ac":12}', facets })).toEqual({
      kind: 'other',
      subtitle: null,
      facts: [{ label: 'Kind', value: 'Tool, Toy' }],
      body: '',
    });
  });

  it.each(['{"rank":2}', '{"heavy":true}'])('keeps a card when only a list value is found in %s', async (data) => {
    expect(await contentOf({ view: cardView, data, facets })).toMatchObject({
      kind: 'card',
      facts: [{ label: 'Kind', value: 'Tool, Toy' }],
      badges: [],
    });
  });

  it('takes the view instead of the parser of a known type', async () => {
    const data = '{"level":1,"castingTime":"Action","reach":"5 feet"}';

    expect((await contentOf({ type: 'spell', view: cardView, data })).facts).toEqual([
      { label: 'Reach', value: '5 feet' },
    ]);
  });

  it.each([null, '{', '[]'])('reads a known type without a usable view (%j) with the parser', async (view) => {
    const data = '{"level":1,"castingTime":"Action","concentration":true,"components":{"material":true}}';

    expect(await contentOf({ type: 'spell', view, data })).toMatchObject({
      kind: 'card',
      facts: [
        { label: 'Casting time', value: 'Action' },
        { label: 'Components', value: 'M' },
      ],
      badges: [{ id: 'concentration', label: 'Concentration' }],
    });
  });

  describe('lists of terms', () => {
    const view = JSON.stringify({
      facts: [
        { id: 'grip', label: { en: 'Grip', de: 'Griff' }, path: 'grip' },
        {
          id: 'traits',
          label: { en: 'Traits (all)', de: 'Merkmale' },
          path: 'traits',
          format: 'flags',
          flags: [{ key: 'wet', label: { en: 'Wet', de: 'Nass' } }],
        },
      ],
    });
    const data = JSON.stringify({ grip: 'Wet', traits: { wet: true } });
    const listsOf = ({ facts }: { facts: readonly { label: string; isTermList?: boolean }[] }) =>
      facts.filter(({ isTermList }) => isTermList).map(({ label: name }) => name);

    it.each([
      ['in the language of the reader', '**Grip:** Wet\n\n**Traits:** Wet, old'],
      ['in another case', '**GRIP** Wet **TRAITS** Wet, old'],
    ])('knows a fact of the description by the name in the view, %s', async (_, description) => {
      const content = await contentOf({ view, data, description });

      expect(content.facts).toHaveLength(2);
      expect(listsOf(content)).toEqual([expect.stringMatching(/^traits$/i)]);
    });

    it('knows it in a text that is not translated for the reader', async () => {
      const content = await contentOf({ view, data, description: '**Traits:** Wet', language: 'en' }, Locale.German);

      expect(content.facts).toEqual([{ label: 'Traits', value: 'Wet', isTermList: true }]);
    });

    it('reads a value of the view in the language of the reader, also for an entry in another one', async () => {
      const content = await contentOf({ view, data, language: 'en' }, Locale.German);

      expect(content.facts).toMatchObject([
        { label: 'Griff', value: 'Wet' },
        { label: 'Merkmale', value: 'Nass', isTermList: true, language: 'de' },
      ]);
    });

    it('takes the facts out of the text of an entry without values when one is a list', async () => {
      const description = 'Old song\n\n**Traits:** Wet\n\n**Kind:** Song\n\nIt hums.';
      const others = [
        { label: 'Kind', values: ['Tool'] },
        { label: 'Age', values: ['Old'] },
      ];

      expect(await contentOf({ view, description, facets: others })).toEqual({
        kind: 'card',
        subtitle: 'Old song',
        facts: [
          { label: 'Age', value: 'Old' },
          { label: 'Traits', value: 'Wet', isTermList: true },
          { label: 'Kind', value: 'Song' },
        ],
        badges: [],
        body: 'It hums.',
        isLinked: true,
      });
      const plain = '**Kind:** Song\n\nIt hums.';
      expect(await contentOf({ view, description: plain })).toMatchObject({ kind: 'other', body: plain });
    });

    it('takes the fact with the very name before one that only starts alike', async () => {
      const alike = JSON.stringify({
        facts: [
          { id: 'traits', label: { en: 'Trait' }, path: 'traits', format: 'flags' },
          { id: 'origin', label: { en: 'Trait origin' }, path: 'origin' },
        ],
      });

      expect(listsOf(await contentOf({ view: alike, data, description: '**Trait origin** Wet' }))).toEqual([]);
    });

    it.each([Locale.English, Locale.German])('knows the components of a spell without a view in %s', async (locale) => {
      const description = '**Range:** Far\n\n**Components:** V, S';
      const content = await contentOf({ type: 'spell', data: '{"level":1}', description }, locale);

      expect(listsOf(content)).toEqual(['Components']);
    });
  });

  it('leaves out a fact with the label of a relationship, also one from the view', async () => {
    const factsWith = async (facet: string | null) =>
      (await contentOf({ view: cardView, data: cardData, relations: [{ facet, label: 'Reach' }] })).facts;

    expect(await factsWith('reach')).toEqual([]);
    expect(await factsWith(null)).toMatchObject([{ label: 'Reach' }]);
  });

  it('leaves out the facet that a relationship shows, whatever the relationship is called', async () => {
    const source = { facets: [{ key: 'kind', label: 'Kind', values: ['Tool'] }] };

    expect((await contentOf({ ...source, relations: [{ facet: 'kind', label: 'Made as' }] })).facts).toEqual([]);
    expect((await contentOf({ ...source, relations: [] })).facts).toEqual([{ label: 'Kind', value: 'Tool' }]);
  });
});
