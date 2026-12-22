import { render, screen, waitFor } from '@testing-library/react';
import { RelayEnvironmentProvider } from 'react-relay';
import { describe, expect, it } from 'vitest';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { createRelayEnvironment } from '../../relay/create-relay-environment';
import { createFixtureApi } from '../../test/api-fixtures';
import { entryFixture } from '../../test/compendium-fixtures';
import { Providers } from '../../test/render-app';
import { useFindEntry } from '../use-find-entry';
import { RuleEntriesProvider } from './rule-entries-provider';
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
          <RuleEntriesProvider systemId="demo" campaignId={campaignId} pack={pack}>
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
});
