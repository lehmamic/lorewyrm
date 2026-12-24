import { render, screen, waitFor } from '@testing-library/react';
import { RelayEnvironmentProvider } from 'react-relay';
import { describe, expect, it } from 'vitest';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { createRelayEnvironment } from '../../relay/create-relay-environment';
import { createFixtureApi } from '../../test/api-fixtures';
import { entryFixture } from '../../test/compendium-fixtures';
import { Providers } from '../../test/render-app';
import { useFindEntry } from '../use-find-entry';
import type { RuleEntries } from './create-rule-entries';
import { useRuleEntries } from './rule-entries-context';
import { RuleEntriesProvider } from './rule-entries-provider';
import type { ReplacedEntry } from './rule-entry';
import { useOfferedEntries } from './use-offered-entries';

const pack: PluginPack = { entries: [{ id: 'demo:class:guard', type: 'class', name: { en: 'Guard' } }] };

function Classes() {
  const { items, status } = useOfferedEntries(pack, { types: ['class'], exceptIds: ['demo:class:hermit'] });
  const ranger = useFindEntry(pack)('demo:class:ranger');

  return (
    <p>
      {status}: {items.map(({ entry }) => entry.name.en).join(', ')} / {ranger ? 'known' : 'unknown'}
    </p>
  );
}

function classFixture(slug: string, name: string) {
  return entryFixture({ id: `demo:class:${slug}`, type: 'class', name, data: null });
}

describe('RuleEntriesProvider', () => {
  it('offers the entries of its campaign only', async () => {
    const fetchGraphQL = createFixtureApi({
      onQuery: (name, { campaignId }) =>
        name === 'loadRuleEntriesQuery' && campaignId !== 'campaign-1'
          ? {
              compendiumEntries: {
                __typename: 'CompendiumEntriesConnection',
                nodes: [],
                pageInfo: { __typename: 'PageInfo', endCursor: null, hasNextPage: false },
              },
            }
          : {},
      compendium: [classFixture('ranger', 'Ranger'), classFixture('hermit', 'Hermit')],
    });
    const environment = createRelayEnvironment(fetchGraphQL);
    const tree = (campaignId: string | null) => (
      <Providers>
        <RelayEnvironmentProvider environment={environment}>
          <RuleEntriesProvider systemId="demo" campaignId={campaignId} pack={pack} replacedEntries={[]}>
            <Classes />
          </RuleEntriesProvider>
        </RelayEnvironmentProvider>
      </Providers>
    );
    const { rerender } = render(tree('campaign-1'));
    expect(await screen.findByText('ready: Guard, Ranger / known')).toBeInTheDocument();

    rerender(tree(null));

    expect(screen.queryByText(/Ranger/)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('ready: Guard / unknown')).toBeInTheDocument());
  });

  it('keeps its entries until the replaced ids are others', async () => {
    const environment = createRelayEnvironment(createFixtureApi());
    const seen = new Set<RuleEntries | null>();
    const Entries = () => {
      seen.add(useRuleEntries());
      return <p>shown</p>;
    };
    const tree = (replacedEntries: ReplacedEntry[]) => (
      <Providers>
        <RelayEnvironmentProvider environment={environment}>
          <RuleEntriesProvider systemId="demo" campaignId={null} pack={pack} replacedEntries={replacedEntries}>
            <Entries />
          </RuleEntriesProvider>
        </RelayEnvironmentProvider>
      </Providers>
    );
    const renamed = () => [{ from: 'demo:class:warden', to: 'demo:class:guard' }];

    const { rerender } = render(tree(renamed()));
    await screen.findByText('shown');
    rerender(tree(renamed()));
    expect(seen.size).toBe(1);
    expect([...seen][0]?.find('demo:class:warden')?.entry.id).toBe('demo:class:guard');

    rerender(tree([]));
    expect(seen.size).toBe(2);
  });
});
