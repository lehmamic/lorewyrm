import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { campaignFixture, createFixtureApi, type FixtureApiOptions } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

const pending = { __typename: 'RuleSystemUpgrade', fromVersion: '1.4.0', toVersion: '2.0.0' };

function setUp(path: string, overrides = {}, onMutation?: FixtureApiOptions['onMutation']) {
  const campaign = campaignFixture({ pendingRuleSystemUpgrade: pending, ...overrides });
  const app = renderApp({ path, fetchGraphQL: createFixtureApi({ campaigns: [campaign], onMutation }) });

  return { ...app, campaign, user: userEvent.setup() };
}

describe('A new major version of the rules in a campaign', () => {
  it('is shown to the game master on the overview with the way to the settings', async () => {
    setUp('/campaigns/campaign-1');

    expect(await screen.findByText('D&D 2024 2.0.0 is available')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View the change' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/settings',
    );
  });

  it('is not shown to players', async () => {
    setUp('/campaigns/campaign-1', { viewerRole: 'PLAYER', viewerCanEdit: false });

    expect(await screen.findByRole('heading', { name: 'The Sunken Crown' })).toBeInTheDocument();
    expect(screen.queryByText('D&D 2024 2.0.0 is available')).not.toBeInTheDocument();
  });

  it('is confirmed in the settings', async () => {
    const onMutation = vi.fn(() => ({
      confirmRuleSystemUpgrade: {
        campaign: { ...campaignFixture(), pendingRuleSystemUpgrade: null },
        errors: null,
      },
    }));
    const { user, container } = setUp('/campaigns/campaign-1/settings', {}, onMutation);

    const button = await screen.findByRole('button', { name: 'Change to version 2.0.0' });
    expect(screen.getByRole('region', { name: 'New version of the rules' })).toHaveTextContent('version 1.4.0');
    await expectNoAxeViolations(container);
    await user.click(button);

    await waitFor(() => expect(button).not.toBeInTheDocument());
    expect(onMutation).toHaveBeenCalledWith('useConfirmRuleSystemUpgradeMutation', { campaignId: 'campaign-1' });
    expect(await screen.findByText('This campaign now plays with version 2.0.0')).toBeInTheDocument();
  });

  it('is no topic in the settings without one', async () => {
    setUp('/campaigns/campaign-1/settings', { pendingRuleSystemUpgrade: null });

    expect(await screen.findByRole('region', { name: 'Basics' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'New version of the rules' })).not.toBeInTheDocument();
  });
});
