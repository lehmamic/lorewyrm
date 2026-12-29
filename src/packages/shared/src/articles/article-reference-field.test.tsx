import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Providers } from '../test/render-app';
import type { ArticleListItem } from './article-list-item';
import { ArticleReferenceField } from './article-reference-field';

const town: ArticleListItem = {
  id: 'town',
  parentId: null,
  name: 'Port Lantern',
  category: 'SETTLEMENT',
  order: null,
  status: 'DRAFT',
  summary: null,
  searchTexts: [],
  isCampaignArticle: false,
  isPlayed: null,
};

describe('ArticleReferenceField', () => {
  it('offers to create a missing article with the preferred category', async () => {
    const onCreate = vi.fn();
    render(
      <Providers>
        <ArticleReferenceField
          aria-label="Location"
          value={null}
          onChange={vi.fn()}
          candidates={[town]}
          preferredCategories={['SETTLEMENT', 'BUILDING']}
          onCreate={onCreate}
        />
      </Providers>,
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Location' }));
    await userEvent.keyboard('Old Mill');
    await userEvent.click(await screen.findByText('Create «Old Mill» as Settlement'));

    expect(onCreate).toHaveBeenCalledWith('Old Mill', 'SETTLEMENT');
  });

  it('selects an existing article', async () => {
    const onChange = vi.fn();
    render(
      <Providers>
        <ArticleReferenceField aria-label="Location" value={null} onChange={onChange} candidates={[town]} />
      </Providers>,
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Location' }));
    await userEvent.click(await screen.findByRole('option', { name: /Port Lantern/ }));

    expect(onChange).toHaveBeenCalledWith('town');
  });
});
