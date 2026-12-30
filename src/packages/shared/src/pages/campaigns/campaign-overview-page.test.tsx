import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { campaignFixture, createFixtureApi, membershipFixture, sessionFixture } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

describe('CampaignOverviewPage', () => {
  it('shows the campaign with its next steps', async () => {
    const { container } = renderApp({
      path: '/campaigns/campaign-1',
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture({ pitch: 'A **drowned** kingdom rises.' })] }),
    });

    expect(await screen.findByRole('heading', { level: 1, name: 'The Sunken Crown' })).toBeInTheDocument();
    expect(screen.getByText('drowned', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Aerthos' })).toHaveAttribute('href', '/worlds/world-1');

    const steps = screen.getByRole('list', { name: 'Next steps' });
    expect(within(steps).getByText('Write a pitch')).toBeInTheDocument();
    expect(within(steps).getByRole('link', { name: 'Open sessions' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/sessions',
    );
    expect(within(steps).getByRole('link', { name: 'Invite players' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/members',
    );

    const glance = screen.getByRole('complementary', { name: 'At a glance' });
    expect(glance.compareDocumentPosition(screen.getByText('drowned'))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);

    await expectNoAxeViolations(container);
  });

  it('shows the next steps only while one is open', async () => {
    const campaign = campaignFixture({
      pitch: 'A drowned kingdom rises.',
      isRhythmChosen: true,
      appearance: { __typename: 'Appearance', color: 'INDIGO', coverImageId: 'image-1' },
      membership: membershipFixture('Campaign', { invitations: [{}] }),
      sessions: [sessionFixture()],
    });
    const open = (overrides: Partial<typeof campaign>) =>
      renderApp({
        path: '/campaigns/campaign-1',
        fetchGraphQL: createFixtureApi({ campaigns: [{ ...campaign, ...overrides }] }),
      });

    const { unmount } = open({});
    expect(await screen.findByText('By arrangement')).toBeInTheDocument();
    expect(screen.queryByText('Next steps')).not.toBeInTheDocument();
    unmount();

    open({ isRhythmChosen: false });
    expect(await screen.findByRole('list', { name: 'Next steps' })).toBeInTheDocument();
  });

  it('shows the world as plain text when the viewer may not open it', async () => {
    const campaign = campaignFixture({ viewerRole: 'PLAYER', viewerCanEdit: false, viewerCanDelete: false });
    renderApp({
      path: '/campaigns/campaign-1',
      fetchGraphQL: createFixtureApi({
        campaigns: [{ ...campaign, world: { ...campaign.world, viewerCanView: false } }],
      }),
    });

    await screen.findByRole('heading', { level: 1, name: 'The Sunken Crown' });

    expect(screen.getByText('World').nextElementSibling).toHaveTextContent('Aerthos');
    expect(screen.queryByRole('link', { name: 'Aerthos' })).not.toBeInTheDocument();
  });
});
