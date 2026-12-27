import type { GraphQLResponse } from 'relay-runtime';
import { describe, expect, it } from 'vitest';

import type { Entry } from '@lorewyrm/plugin-api';

import cases from '../../../../plugin-api/fixtures/rule-entry-cases.json';
import { Locale } from '../../i18n/locale';
import { createRelayEnvironment } from '../../relay/create-relay-environment';
import { entryFixture } from '../../test/compendium-fixtures';
import { createLocalRuleEntries } from './create-local-rule-entries';
import { loadRuleEntriesByIds } from './load-rule-entries';

const locales = [Locale.English, Locale.German];

function textsOf({ name, description, summary }: Partial<Entry>, locale: Locale) {
  return { name: name?.[locale], description: description?.[locale], summary: summary?.[locale] };
}

async function loaded(expected: Entry, locale: Locale) {
  const { name, description, summary } = textsOf(expected, locale);
  const node = entryFixture({
    id: expected.id,
    type: expected.type,
    name,
    description: description ?? null,
    summary: summary ?? null,
    data: null,
  });
  const environment = createRelayEnvironment(() =>
    Promise.resolve({ data: { compendiumEntriesByIds: [node] } } as unknown as GraphQLResponse),
  );
  const scope = {
    systemId: 'dnd-2024',
    campaignId: null,
    onlyAssigned: false,
    onlyUnlocked: false,
    locale,
  };
  const [found] = await loadRuleEntriesByIds(environment, scope, [expected.id]);
  return found!.entry;
}

async function local(entry: Entry, locale: Locale) {
  const entries = createLocalRuleEntries({
    pack: { entries: [] },
    compendium: [{ originalLanguage: 'en', entries: [entry] }],
    locale,
  });
  return (await entries.resolve([entry.id]))[entry.id]!;
}

describe.each(cases)('rule entry of $name', (one) => {
  const entry = one.entry as unknown as Entry;
  const expected = one.expected as unknown as Entry;

  it.each(locales)('has the shared texts in %s from the server and from local sources', async (locale) => {
    expect(textsOf(await loaded(expected, locale), locale)).toEqual(textsOf(expected, locale));
    expect(textsOf(await local(entry, locale), locale)).toEqual(textsOf(expected, locale));
  });
});
