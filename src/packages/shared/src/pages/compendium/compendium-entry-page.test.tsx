import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { campaignFixture, createFixtureApi } from '../../test/api-fixtures';
import { caveToad } from '../../test/compendium-fixtures';
import { renderApp } from '../../test/render-app';
import { scopeOf, surfaceOf, testSurface, testTheme } from '../../test/themed-plugin';

const rolls = JSON.stringify([{ id: 'bite', type: 'attack', stat: 'attack' }]);
const versions: Record<string, object> = {
  almanac: { ...caveToad, rolls, textSource: 'almanac', description: 'A giant toad.' },
  handbook: { ...caveToad, rolls, textSource: 'handbook', description: 'A pale toad.' },
};

function renderEntry(search: string, entries = versions) {
  const onQuery = vi.fn((_name: string, variables: Record<string, unknown>) => ({
    applyingEntries: [entries.almanac],
    compendiumEntriesByIds: [entries[String(variables.version)] ?? entries.almanac],
  }));
  const { container } = renderApp({
    path: `/campaigns/campaign-1/compendium/entries/${encodeURIComponent(caveToad.id)}${search}`,
    fetchGraphQL: createFixtureApi({ campaigns: [campaignFixture()], onQuery }),
  });

  return { container, onQuery };
}

describe('CompendiumEntryPage', () => {
  it('shows the version that applies without a notice', async () => {
    renderEntry('');

    expect(await screen.findByText('A giant toad.')).toBeInTheDocument();
    expect(screen.queryByText(/This is the version from/)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Print card' })).toBeInTheDocument();
  });

  it('shows a replaced version with its rolls and leads to the one that applies', async () => {
    const user = userEvent.setup();
    const { container, onQuery } = renderEntry('?version=handbook');

    expect(await screen.findByText('A pale toad.')).toBeInTheDocument();
    expect(screen.getByText('This is the version from handbook')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Print card' })).not.toBeInTheDocument();
    expect(onQuery).toHaveBeenCalledWith('entryRollsQuery', expect.objectContaining({ preferredSource: 'handbook' }));
    await expectNoAxeViolations(container);
    await user.click(screen.getByRole('link', { name: 'Show the version that applies' }));

    expect(await screen.findByText('A giant toad.')).toBeInTheDocument();
    expect(screen.queryByText(/This is the version from/)).not.toBeInTheDocument();
  });

  it('says when the linked version applies', async () => {
    renderEntry('?version=almanac');

    expect(await screen.findByText('This is the version from almanac. It applies here.')).toBeInTheDocument();
  });

  it('says when the linked version is not open', async () => {
    renderEntry('?version=atlas');

    expect(await screen.findByText('The version from atlas is not available to you')).toBeInTheDocument();
    expect(screen.getByText('You see the version from almanac.')).toBeInTheDocument();
  });

  it('adds nothing to a locked entry', async () => {
    renderEntry('?version=handbook', {
      almanac: { ...caveToad, restricted: true, textSource: null, description: null },
    });

    expect(await screen.findByText('This entry is locked')).toBeInTheDocument();
    expect(screen.queryByText(/not available to you/)).not.toBeInTheDocument();
  });
});

describe('CompendiumEntryPage of a rule system with a theme', () => {
  const themedToad = { ...caveToad, description: 'A giant toad.', theme: JSON.stringify(testTheme) };

  it.each([
    ['in a campaign', '/campaigns/campaign-1'],
    ['outside a campaign', ''],
  ])('shows the entry in the theme %s', async (_, base) => {
    renderApp({
      path: `${base}/compendium/entries/${encodeURIComponent(caveToad.id)}`,
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture()],
        onQuery: () => ({ applyingEntries: [themedToad], compendiumEntriesByIds: [themedToad] }),
      }),
    });

    const text = await screen.findByText('A giant toad.');
    expect(surfaceOf(text)).toBe(testSurface.dark);
    expect(scopeOf(screen.getByRole('heading', { level: 1 }))).toBeNull();
  });

  it('has no scope without a theme', async () => {
    renderEntry('');

    expect(scopeOf(await screen.findByText('A giant toad.'))).toBeNull();
  });
});
