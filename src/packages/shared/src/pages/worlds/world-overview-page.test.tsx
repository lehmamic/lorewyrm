import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { campaignFixture, createFixtureApi, worldFixture } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

describe('WorldOverviewPage', () => {
  it('renders description and setting notes as Markdown', async () => {
    const { container } = renderApp({
      path: '/worlds/world-1',
      fetchGraphQL: createFixtureApi({
        worlds: [
          worldFixture({
            kind: 'OFFICIAL_SETTING',
            name: 'Eberron',
            settingName: 'Eberron',
            description: '## Khorvaire\n\nA continent after the **Last War**.',
            settingNotes: '- No dragonmarks\n- [Wiki](https://example.com)',
          }),
        ],
      }),
    });

    expect(await screen.findByRole('heading', { level: 2, name: 'Khorvaire' })).toBeInTheDocument();
    expect(screen.getByText('Last War', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Setting notes' })).toBeInTheDocument();
    expect(screen.getByText('No dragonmarks').tagName).toBe('LI');
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Wiki' })).toHaveAttribute('target', '_blank');

    await expectNoAxeViolations(container);
  });

  it('lists the campaigns that play a session here as guests', async () => {
    renderApp({
      path: '/worlds/world-1',
      fetchGraphQL: createFixtureApi({
        worlds: [worldFixture()],
        guestCampaigns: [campaignFixture({ id: 'campaign-2', name: 'Shadows of Sharn' })],
      }),
    });

    const guests = await screen.findByRole('region', { name: 'Guest campaigns' });
    expect(within(guests).getByRole('link', { name: /Shadows of Sharn/ })).toBeInTheDocument();
  });

  it('offers a new campaign only to those who may edit the world', async () => {
    renderApp({
      path: '/worlds/world-1',
      fetchGraphQL: createFixtureApi({ worlds: [worldFixture({ viewerRole: 'READER', viewerCanEdit: false })] }),
    });

    expect(await screen.findByRole('link', { name: 'World wiki' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'New campaign in this world' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'World settings' })).not.toBeInTheDocument();
  });

  it('shows no setting notes section without notes', async () => {
    renderApp({ path: '/worlds/world-1', fetchGraphQL: createFixtureApi({ worlds: [worldFixture()] }) });

    expect(await screen.findByText('A shattered continent.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Setting notes' })).not.toBeInTheDocument();
  });
});
