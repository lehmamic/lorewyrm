import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import type { Entry } from '@lorewyrm/plugin-api';

import { Locale } from '../i18n/locale';
import { Providers } from '../test/render-app';
import { testBundle } from '../test/test-plugin-host';
import { EntryValueFormat } from './read-entry-view';
import { useAbilityNames } from './use-ability-names';
import { type EntryContent, useEntryContent } from './use-entry-content';
import { useEntryView } from './use-entry-view';

const folder = join(import.meta.dirname, '../../../../systems/dnd-2024/srd');
const { entryViews = {} } = testBundle('dnd-2024').pack;

function entriesOf(type: string): Entry[] {
  return JSON.parse(readFileSync(join(folder, `${type}.json`), 'utf8')) as Entry[];
}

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
  const entries = entriesOf(type);

  it.each([Locale.English, Locale.German])('shows the whole SRD like the parser in %s', async (locale) => {
    const { contentOf, names } = await readers(locale);
    const named = (content: EntryContent) =>
      content.kind === 'statblock'
        ? { ...content, abilities: content.abilities.map((score) => ({ label: names[score.key], ...score })) }
        : content;
    const facets = [{ label: 'Facet', values: ['one', 'two'] }];
    const compared = entries.flatMap(({ description, data }) =>
      [description?.[locale] ?? null, null].map((text) => {
        const source = { type, language: locale, description: text, data: JSON.stringify(data), facets };
        return {
          withView: named(contentOf({ ...source, view: JSON.stringify(entryViews[type]) })),
          withParser: named(contentOf({ ...source, view: null })),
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
        return [...facts, ...badges].map((shown) => ({ ...shown, isListOnly: shown.isListOnly === true }));
      });

    expect(values(entryViews[type]!)).toEqual(values(null));
  });

  it('uses only formats the app knows', () => {
    const formats = (entryViews[type]?.facts ?? []).map(({ format }) => format ?? 'text');

    expect(formats.filter((format) => !Object.values<string>(EntryValueFormat).includes(format))).toEqual([]);
  });
});
