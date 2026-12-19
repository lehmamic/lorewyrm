import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { campaignFixture, createFixtureApi, worldFixture } from '../test/api-fixtures';
import { renderApp } from '../test/render-app';

const eberron = {
  __typename: 'WorldSummary',
  worldId: 'world-2',
  name: 'Eberron',
  kind: 'OFFICIAL_SETTING',
  appearance: { __typename: 'Appearance', color: 'AMBER', coverImageId: null },
  viewerCanView: true,
};

const fetchGraphQL = () =>
  createFixtureApi({
    worlds: [worldFixture(), worldFixture({ id: 'world-2', name: 'Eberron', kind: 'OFFICIAL_SETTING' })],
    campaigns: [
      campaignFixture(),
      campaignFixture({ id: 'campaign-2', name: 'Shadows of Sharn', viewerRole: 'PLAYER', world: eberron }),
    ],
  });

describe('CampaignSwitcher', () => {
  it('asks to choose a campaign on the list', async () => {
    renderApp({ path: '/campaigns', fetchGraphQL: fetchGraphQL() });

    expect(await screen.findByRole('button', { name: 'Switch campaign' })).toHaveTextContent('Choose a campaign');
  });

  it('groups campaigns by world, marks the active one and switches', async () => {
    const user = userEvent.setup();
    const { router } = renderApp({ path: '/campaigns/campaign-1', fetchGraphQL: fetchGraphQL() });

    const trigger = await screen.findByRole('button', { name: 'Switch campaign' });
    expect(trigger).toHaveTextContent('The Sunken Crown');

    await user.click(trigger);

    const menu = await screen.findByRole('menu');
    expect(within(menu).getByText('Aerthos')).toBeInTheDocument();
    expect(within(menu).getByText('Eberron')).toBeInTheDocument();
    expect(within(menu).getByRole('menuitem', { name: /The Sunken Crown/ })).toHaveAttribute('aria-current', 'true');
    expect(within(menu).getByRole('menuitem', { name: /Shadows of Sharn/ })).toHaveTextContent('Player');

    await user.click(within(menu).getByRole('menuitem', { name: /Shadows of Sharn/ }));

    expect(router.state.location.pathname).toBe('/campaigns/campaign-2');
  });

  it('offers a new campaign', async () => {
    const user = userEvent.setup();
    const { router } = renderApp({ path: '/campaigns', fetchGraphQL: fetchGraphQL() });

    await user.click(await screen.findByRole('button', { name: 'Switch campaign' }));
    await user.click(await screen.findByRole('menuitem', { name: 'New campaign' }));

    expect(router.state.location.pathname).toBe('/campaigns/new');
  });
});
