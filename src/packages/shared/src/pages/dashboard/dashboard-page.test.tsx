import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@dm-tool/design-system/testing';

import { campaignFixture, createFixtureApi, worldFixture } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

describe('DashboardPage', () => {
  it('invites to start the first campaign when there is nothing yet', async () => {
    renderApp({ path: '/' });

    expect(await screen.findByText('Start your first campaign')).toBeInTheDocument();
  });

  it('shows the campaigns I lead and play in and my worlds', async () => {
    const { container } = renderApp({
      path: '/',
      fetchGraphQL: createFixtureApi({
        worlds: [worldFixture()],
        campaigns: [
          campaignFixture(),
          campaignFixture({ id: 'campaign-2', name: 'Shadows of Sharn', viewerRole: 'PLAYER' }),
        ],
      }),
    });

    const leading = await screen.findByRole('region', { name: 'I lead' });
    expect(within(leading).getByRole('link', { name: /The Sunken Crown/ })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1',
    );
    expect(within(screen.getByRole('region', { name: 'I play in' })).getByText('Shadows of Sharn')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Worlds' })).getByText('Aerthos')).toBeInTheDocument();
    expect(screen.getByText('No sessions planned yet')).toBeInTheDocument();

    await expectNoAxeViolations(container);
  });
});
