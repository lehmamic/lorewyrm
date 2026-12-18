import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { articleFixture, campaignFixture, createFixtureApi } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

const town = articleFixture({ id: 'town', name: 'Port Lantern' });
const heist = articleFixture({ id: 'heist', name: 'The heist', category: 'PLOT', isCampaignArticle: true });

describe('CampaignArticlesPage', () => {
  it('lists campaign articles and offers the world wiki for references', async () => {
    renderApp({
      path: '/campaigns/campaign-1/articles/heist',
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture()], articles: [town, heist] }),
    });

    expect(await screen.findByRole('heading', { level: 2, name: 'The heist' })).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: 'The heist' })).toBeInTheDocument();
    expect(screen.queryByRole('treeitem', { name: 'Port Lantern' })).not.toBeInTheDocument();
  });

  it('keeps unreleased articles from players', async () => {
    renderApp({
      path: '/campaigns/campaign-1/articles/heist',
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture({ viewerRole: 'PLAYER', viewerCanEdit: false })],
        articles: [],
      }),
    });

    expect(await screen.findByText('This article was not found')).toBeInTheDocument();
    expect(screen.queryByRole('tree')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New article' })).not.toBeInTheDocument();
  });
});
