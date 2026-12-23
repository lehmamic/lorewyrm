import type { GraphQLResponse } from 'relay-runtime';
import { describe, expect, it } from 'vitest';

import { Locale } from '../../i18n/locale';
import { createRelayEnvironment, type GraphQLRequest } from '../../relay/create-relay-environment';
import { entryFixture } from '../../test/compendium-fixtures';
import { loadRuleEntries, loadRuleEntriesByIds, type RuleEntryScope } from './load-rule-entries';

const scope: RuleEntryScope = {
  systemId: 'demo',
  campaignId: 'campaign-1',
  onlyAssigned: false,
  onlyUnlocked: false,
  locale: Locale.German,
};

function environmentOf(answer: (variables: GraphQLRequest['variables']) => Record<string, unknown>) {
  const requests: GraphQLRequest['variables'][] = [];
  const environment = createRelayEnvironment(({ variables }) => {
    requests.push(variables);
    return Promise.resolve({ data: answer(variables) } as GraphQLResponse);
  });
  return { environment, requests };
}

describe('loadRuleEntries', () => {
  it('reads every page of the campaign and maps the rules', async () => {
    const pages = [
      entryFixture({
        id: 'demo:class:guard',
        type: 'class',
        name: 'Wache',
        tags: ['martial'],
        data: '{"hitDie":10}',
        choices: '[{"id":"skills","type":"pick","count":2}]',
        grants: '[]',
      }),
      entryFixture({ id: 'demo:class:scholar', type: 'class', name: 'Gelehrte', description: null, data: null }),
    ];
    const { environment, requests } = environmentOf(({ cursor }) => ({
      compendiumEntries: {
        __typename: 'CompendiumEntriesConnection',
        nodes: [cursor ? pages[1] : pages[0]],
        pageInfo: { __typename: 'PageInfo', endCursor: cursor ? 'end' : 'next', hasNextPage: !cursor },
      },
    }));

    const entries = await loadRuleEntries(environment, scope, { types: ['class'], anyTags: ['martial', 'arcane'] });

    expect(entries.map(({ entry }) => entry)).toEqual([
      {
        id: 'demo:class:guard',
        type: 'class',
        name: { en: 'Wache', de: 'Wache' },
        description: { en: 'You hurl a mote of fire.', de: 'You hurl a mote of fire.' },
        tags: ['martial'],
        data: { hitDie: 10 },
        choices: [{ id: 'skills', type: 'pick', count: 2 }],
        grants: [],
      },
      { id: 'demo:class:scholar', type: 'class', name: { en: 'Gelehrte', de: 'Gelehrte' }, tags: [] },
    ]);
    expect(requests).toHaveLength(2);
    expect(requests[0]).toMatchObject({
      systemId: 'demo',
      campaignId: 'campaign-1',
      onlyAssigned: false,
      types: ['class'],
      anyTags: ['martial', 'arcane'],
      locale: 'de',
    });
    expect(requests[1]).toMatchObject({ cursor: 'next' });
  });

  it('asks for the character of someone else without the books only an administrator reads', async () => {
    const { environment, requests } = environmentOf(() => ({
      compendiumEntries: {
        __typename: 'CompendiumEntriesConnection',
        nodes: [],
        pageInfo: { __typename: 'PageInfo', endCursor: null, hasNextPage: false },
      },
      compendiumEntriesByIds: [],
    }));
    const ofSomeoneElse = { ...scope, onlyAssigned: true };

    await loadRuleEntries(environment, ofSomeoneElse, { types: ['class'] });
    await loadRuleEntriesByIds(environment, ofSomeoneElse, ['demo:spell:0']);

    expect(requests.map(({ onlyAssigned }) => onlyAssigned)).toEqual([true, true]);
  });

  it('asks for the content of a campaign only with the books that are open to everyone in it', async () => {
    const { environment, requests } = environmentOf(() => ({
      compendiumEntries: {
        __typename: 'CompendiumEntriesConnection',
        nodes: [],
        pageInfo: { __typename: 'PageInfo', endCursor: null, hasNextPage: false },
      },
      compendiumEntriesByIds: [],
    }));
    const ofTheCampaign = { ...scope, onlyUnlocked: true };

    await loadRuleEntries(environment, ofTheCampaign, { types: ['class'] });
    await loadRuleEntriesByIds(environment, ofTheCampaign, ['demo:spell:0']);

    expect(requests.map(({ onlyUnlocked }) => onlyUnlocked)).toEqual([true, true]);
  });

  it('reads ids in batches and marks locked and removed entries', async () => {
    const { environment, requests } = environmentOf(({ ids }) => ({
      compendiumEntriesByIds: (ids as string[]).map((id) =>
        entryFixture({ id, data: null, restricted: id.endsWith(':0'), removed: id.endsWith(':1') }),
      ),
    }));
    const ids = Array.from({ length: 450 }, (_, index) => `demo:spell:${index}`);

    const entries = await loadRuleEntriesByIds(environment, scope, ids);

    expect(requests.map((variables) => (variables.ids as string[]).length)).toEqual([200, 200, 50]);
    expect(entries.map(({ entry }) => entry.id)).toEqual(ids);
    expect(entries.filter(({ isOpen }) => !isOpen).map(({ entry }) => entry.id)).toEqual([
      'demo:spell:0',
      'demo:spell:1',
    ]);
  });
});
