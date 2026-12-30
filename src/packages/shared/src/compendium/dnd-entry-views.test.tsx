import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import { Locale } from '../i18n/locale';
import { Providers } from '../test/render-app';
import { testBundle, testEntries } from '../test/test-plugin-host';
import { EntryValueFormat } from './read-entry-view';
import { useAbilityNames } from './use-ability-names';
import { type EntryContent, useEntryContent } from './use-entry-content';
import { useEntryView } from './use-entry-view';

const { entryViews = {} } = testBundle('dnd-2024').pack;
const srd = testEntries('dnd-2024');

async function readers(locale: Locale) {
  const { result } = renderHook(
    () => ({ contentOf: useEntryContent(), viewOf: useEntryView(), names: useAbilityNames() }),
    { wrapper: ({ children }: { children: ReactNode }) => <Providers locale={locale}>{children}</Providers> },
  );
  await waitFor(() => expect(result.current).not.toBeNull());
  return result.current;
}

describe.each([
  { type: 'spell', minimum: 300 },
  { type: 'monster', minimum: 90 },
])('the D&D view of a $type', ({ type, minimum }) => {
  const entries = srd.filter((entry) => entry.type === type);

  // The parser knows no rules, so only a view has the German letter of the somatic component.
  const inWordsOfTheView = <T extends { label: string; value?: unknown }>(facts: readonly T[], locale: Locale) =>
    facts.map((fact) =>
      type === 'spell' && locale === Locale.German && fact.label === 'Komponenten' && typeof fact.value === 'string'
        ? { ...fact, value: fact.value.replace(/^(V, )?S\b/, '$1G') }
        : fact,
    );

  it.each([Locale.English, Locale.German])('shows the whole SRD like the parser in %s', async (locale) => {
    const { contentOf, names } = await readers(locale);
    const named = (content: EntryContent) =>
      content.kind === 'statblock'
        ? { ...content, abilities: content.abilities.map((score) => ({ label: names[score.key], ...score })) }
        : content;
    const withFactsOfTheView = <T extends EntryContent>(content: T) => ({
      ...content,
      facts: inWordsOfTheView(content.facts, locale),
    });
    const facets = [{ label: 'Facet', values: ['one', 'two'] }];
    const compared = entries.flatMap(({ description, data }) =>
      [description?.[locale] ?? null, null].map((text) => {
        const source = { type, language: locale, description: text, data: JSON.stringify(data), facets };
        return {
          withView: named(contentOf({ ...source, view: JSON.stringify(entryViews[type]) })),
          withParser: withFactsOfTheView(named(contentOf({ ...source, view: null }))),
        };
      }),
    );

    expect(entries.length).toBeGreaterThanOrEqual(minimum);
    expect(compared.every(({ withParser }) => withParser.kind !== 'other' && withParser.facts.length > 0)).toBe(true);
    expect(compared.map(({ withView }) => withView)).toEqual(compared.map(({ withParser }) => withParser));
  });

  it('gives lists the same values as the parser', async () => {
    const { viewOf } = await readers(Locale.German);
    const values = (view: (typeof entryViews)[string] | null) =>
      entries.map(({ data }) => {
        const { facts = [], badges = [] } = viewOf(type, view, data) ?? {};
        // The parser knows no rules, so only a view names the entry that explains a badge.
        const unlinked = badges.map(({ entry: _, ...badge }) => badge);
        return inWordsOfTheView([...facts, ...unlinked], Locale.German).map((shown) => ({
          ...shown,
          isListOnly: shown.isListOnly === true,
        }));
      });

    expect(values(entryViews[type]!)).toEqual(values(null));
  });

  it('explains its badges with entries of the SRD', () => {
    const explained = (entryViews[type]?.badges ?? []).flatMap(({ entry }) => entry ?? []);

    expect(explained.filter((id) => !srd.some((entry) => entry.id === id))).toEqual([]);
  });

  it('uses only formats the app knows', () => {
    const formats = (entryViews[type]?.facts ?? []).map(({ format }) => format ?? 'text');

    expect(formats.filter((format) => !Object.values<string>(EntryValueFormat).includes(format))).toEqual([]);
  });
});
