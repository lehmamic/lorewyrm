import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { GraphQLResponse } from 'relay-runtime';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import type { FetchGraphQL, GraphQLRequest } from '../relay/create-relay-environment';
import { campaignFixture, characterFixture, createFixtureApi } from '../test/api-fixtures';
import { renderApp } from '../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../test/test-plugin-host';

const list = '/campaigns/campaign-1/characters';
const isPackRequest = ({ query }: GraphQLRequest) => query.includes('usePluginSourceQuery');

type Options = { failures?: number; deletedVersion?: string; needsClientUpdate?: boolean };

function setUp(path: string, { failures = 0, deletedVersion, needsClientUpdate = false }: Options = {}) {
  const current = rulePluginFixture(testBundle('dnd-2024'));
  const rulePlugin = deletedVersion
    ? { ...current, id: `dnd-2024@${deletedVersion}`, version: deletedVersion }
    : current;
  const campaign = campaignFixture({
    ruleSystem: { __typename: 'RuleSystem', id: 'dnd-2024', name: 'Rules' },
    rulePlugin,
    characters: [
      characterFixture({
        name: 'Aria',
        status: 'ACTIVE',
        rulePlugin: needsClientUpdate ? null : rulePlugin,
        rulePluginNeedsClientUpdate: needsClientUpdate,
        state: JSON.stringify({ systemId: 'dnd-2024', level: 1, values: {}, choices: {}, entries: [] }),
        calculation: {
          __typename: 'CharacterCalculation',
          pluginVersion: rulePlugin.version,
          stats: JSON.stringify({ values: { armorClass: 17 } }),
          rolls: '[]',
        },
      }),
    ],
  });
  const api = createFixtureApi({
    campaigns: [campaign],
    onQuery: (name) => (deletedVersion && name === 'usePluginSourceQuery' ? { rulePlugin: current } : {}),
  });
  let left = failures;
  const fetchGraphQL = vi.fn<FetchGraphQL>((request) =>
    isPackRequest(request) && left-- > 0
      ? Promise.reject<GraphQLResponse>(new Error('offline'))
      : (api(request) as Promise<GraphQLResponse>),
  );
  const app = renderApp({ path, fetchGraphQL, createPluginHost: () => createTestPluginHost() });
  return {
    ...app,
    user: userEvent.setup(),
    packRequests: () => fetchGraphQL.mock.calls.filter(([request]) => isPackRequest(request)).length,
    otherQueries: () =>
      fetchGraphQL.mock.calls.map(([request]) => request).filter((request) => !isPackRequest(request)),
  };
}

describe('RulesBoundary', () => {
  it('loads the rule pack once for every page of a campaign and never with another query', async () => {
    const { router, packRequests, otherQueries } = setUp(list);

    await screen.findByRole('link', { name: 'Aria' });
    await router.navigate(`${list}/character-1`);
    expect(await screen.findByRole('heading', { level: 1, name: 'Aria' })).toBeInTheDocument();
    expect(await screen.findByRole('tab', { name: 'Inventory' })).toBeInTheDocument();
    await router.navigate('/campaigns/campaign-1/statblocks');
    await screen.findByRole('heading', { level: 1 });

    expect(packRequests()).toBe(1);
    for (const { query } of otherQueries()) {
      expect(query).not.toMatch(/^\s*(pack|script)$/m);
    }
  });

  it('tries again after the pack could not be loaded', async () => {
    const silence = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container, user, packRequests } = setUp(`${list}/character-1`, { failures: 1 });

    expect(await screen.findByText('The rule system could not be loaded')).toBeInTheDocument();
    await expectNoAxeViolations(container);
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('tab', { name: 'Inventory' })).toBeInTheDocument();
    expect(packRequests()).toBe(2);
    silence.mockRestore();
  });

  it('runs the current version when the server has deleted the one of an open view', async () => {
    setUp(`${list}/character-1`, { deletedVersion: '0.0.1' });

    expect(await screen.findByRole('tab', { name: 'Inventory' })).toBeInTheDocument();
    expect(screen.queryByText('The rule system could not be loaded')).not.toBeInTheDocument();
  });

  it('labels stored values of a deleted version with the current one', async () => {
    setUp(`${list}/character-1`, { deletedVersion: '0.0.1', needsClientUpdate: true });

    expect(await screen.findByText('Armor Class')).toBeInTheDocument();
    expect(screen.queryByText('armorClass')).not.toBeInTheDocument();
  });

  it('offers a new try where characters are created', async () => {
    const { container, user, packRequests } = setUp(list, { failures: 1 });

    expect(await screen.findByText('The rule system could not be loaded')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Aria' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create character' })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('button', { name: 'Create character' })).toBeInTheDocument();
    expect(screen.queryByText('The rule system could not be loaded')).not.toBeInTheDocument();
    expect(packRequests()).toBe(2);
  });
});
