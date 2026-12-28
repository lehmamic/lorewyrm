import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { campaignFixture, createFixtureApi, storyEntryFixture, storySessionFixture } from '../test/api-fixtures';
import { stubIntersections } from '../test/intersection';
import { renderApp } from '../test/render-app';

const parsed = vi.hoisted(() => vi.fn());

vi.mock('../markdown/markdown-text', () => ({
  MarkdownText: ({ children }: { children: string }) => {
    parsed(children);
    return <p>{children}</p>;
  },
}));

describe('StoryList', () => {
  it('does not parse the texts again that are already there when a page loads', async () => {
    const view = stubIntersections();
    const story = Array.from({ length: 12 }, (_, index) =>
      storySessionFixture({
        sessionId: `session-${index}`,
        title: `Night ${index}`,
        entries: [storyEntryFixture({ logId: `log-${index}`, text: `Text ${index}` })],
      }),
    );
    renderApp({
      path: '/campaigns/campaign-1/story',
      fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture({ story })] }),
    });
    const last = await screen.findByRole('article', { name: 'Night 9' });
    parsed.mockClear();

    await view.scrollIntoViewport(last);
    await screen.findByRole('article', { name: 'Night 11' });

    expect(parsed).toHaveBeenCalledWith('Text 11');
    expect(parsed).not.toHaveBeenCalledWith('Text 0');
    expect(parsed).not.toHaveBeenCalledWith('Text 8');
  });
});
