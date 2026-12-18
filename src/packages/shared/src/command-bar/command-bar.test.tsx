import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@dm-tool/design-system/testing';

import { campaignFixture, createFixtureApi } from '../test/api-fixtures';
import { caveToad, compendiumQueries, emberDart, frostVeil, lockedEntry } from '../test/compendium-fixtures';
import { renderApp } from '../test/render-app';

function renderAt(path: string) {
  return renderApp({
    path,
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture(), campaignFixture({ id: 'campaign-2', name: 'Salt and Ash' })],
      onQuery: compendiumQueries([caveToad, emberDart, frostVeil, lockedEntry]),
    }),
  });
}

async function openBar() {
  await screen.findByRole('heading', { level: 1 });
  const isPrevented = !fireEvent.keyDown(window, { key: 'p', metaKey: true });
  const dialog = await screen.findByRole('dialog', { name: 'Search and commands' });

  return { isPrevented, bar: within(dialog), input: within(dialog).getByRole('combobox') };
}

describe('CommandBar', () => {
  it('opens with the shortcut instead of the print dialog and jumps to a campaign', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/');
    const { isPrevented, bar, input } = await openBar();

    expect(isPrevented).toBe(true);
    expect(await bar.findByRole('option', { name: 'Dashboard' })).toBeInTheDocument();
    await expectNoAxeViolations(screen.getByRole('dialog'));

    await user.type(input, 'salt');
    await user.click(await bar.findByRole('option', { name: 'Salt and Ash' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-2'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens from the header button and leaves other shortcuts alone', async () => {
    const user = userEvent.setup();
    renderAt('/');
    const button = await screen.findByRole('button', { name: 'Search and commands' });

    expect(fireEvent.keyDown(window, { key: 'p', metaKey: true, shiftKey: true })).toBe(true);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(button);

    expect(await screen.findByRole('dialog', { name: 'Search and commands' })).toBeInTheDocument();
  });

  it('searches only the compendium of the campaign after a #', async () => {
    const user = userEvent.setup();
    const { router } = renderAt('/campaigns/campaign-1');
    const { bar, input } = await openBar();

    await user.type(input, '#ember');

    const hit = await bar.findByRole('option', { name: /Ember Dart/ });
    await waitFor(() => expect(bar.getAllByRole('option')).toHaveLength(1));
    await user.click(hit);

    await waitFor(() => expect(router.state.location.pathname).toContain('/campaigns/campaign-1/compendium/entries/'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Ember Dart' })).toBeInTheDocument();
  });

  it('mixes modes and compendium entries without a prefix', async () => {
    const user = userEvent.setup();
    renderAt('/campaigns/campaign-1');
    const { bar, input } = await openBar();

    expect(await bar.findByRole('option', { name: 'Books' })).toBeInTheDocument();
    await user.type(input, 'toad');

    expect(await bar.findByRole('option', { name: /Cave Toad/ })).toBeInTheDocument();
    expect(bar.queryByRole('option', { name: /Deep Toad/ })).not.toBeInTheDocument();
  });

  it('finds nothing of a locked book', async () => {
    const user = userEvent.setup();
    renderAt('/campaigns/campaign-1');
    const { bar, input } = await openBar();

    await user.type(input, '#deep toad');

    expect(await bar.findByText('Nothing found. Try another word.')).toBeInTheDocument();
    expect(bar.queryByRole('option')).not.toBeInTheDocument();
  });

  it('asks for a campaign when # is used outside of one', async () => {
    const user = userEvent.setup();
    renderAt('/');
    const { bar, input } = await openBar();

    await user.type(input, '#ember');

    expect(await bar.findByText('Open a campaign to search its compendium.')).toBeInTheDocument();
  });
});
