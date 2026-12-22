import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import type { PluginHost } from '../rule-engine/plugin-host';
import { campaignFixture, createFixtureApi } from '../test/api-fixtures';
import {
  caveToad,
  compendiumQueries,
  emberDart,
  type EntryFixture,
  entryFixture,
  lockedEntry,
  rulePluginFixture,
  tideRing,
} from '../test/compendium-fixtures';
import { findDetails, queryDetails } from '../test/find-details';
import { renderApp } from '../test/render-app';
import { createTestPluginHost } from '../test/test-plugin-host';

async function openPeek(entry: EntryFixture, options: { pluginHost?: PluginHost; hasPlugin?: boolean } = {}) {
  const user = userEvent.setup();
  const campaign = campaignFixture({
    pitch: `Look at [this entry](entry:${entry.id}).`,
    rulePlugin: (options.hasPlugin ?? true) ? rulePluginFixture : null,
  });
  const app = renderApp({
    path: '/campaigns/campaign-1',
    pluginHost: options.pluginHost,
    fetchGraphQL: createFixtureApi({ campaigns: [campaign], onQuery: compendiumQueries([entry, emberDart]) }),
  });
  await user.click(await screen.findByRole('link', { name: 'this entry' }));
  const peek = within(await findDetails(entry.name));

  return { ...app, user, peek };
}

const attack = { type: 'attack' as const, total: 17, dice: [{ sides: 20, value: 17, kept: true }], outcome: null };

describe('compendium peek', () => {
  it('shows a monster with its statblock', async () => {
    const { peek } = await openPeek(caveToad);

    expect(peek.getByText('Small Beast, Unaligned')).toBeInTheDocument();
    expect(peek.getByText('AC').nextElementSibling).toHaveTextContent('11');
    expect(peek.getByRole('list', { name: 'Abilities' })).toHaveTextContent('12 (+1)');
    expect(peek.queryByRole('table')).not.toBeInTheDocument();
    expect(peek.getByRole('heading', { name: 'Actions' })).toBeInTheDocument();
    await expectNoAxeViolations(queryDetails()!);
  });

  it('names the rarity of an entry that has one', async () => {
    const { peek } = await openPeek(tideRing);

    expect(await peek.findByText('Rare')).toBeInTheDocument();
  });

  it('follows an entry link inside the peek and opens the entry page', async () => {
    const { peek, user } = await openPeek(caveToad);

    await user.click(peek.getByRole('link', { name: 'Ember Dart' }));

    const next = within(await findDetails('Ember Dart'));
    expect(next.getByRole('link', { name: 'Open' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/compendium/entries/dnd-2024%3Aspell%3Aember-dart',
    );
  });

  it('shows only the name and a locked state for a locked entry', async () => {
    const { peek } = await openPeek(lockedEntry);

    expect(peek.getByText('This entry is locked')).toBeInTheDocument();
    expect(peek.queryByText(/Source/)).not.toBeInTheDocument();
  });

  it('falls back to a plain view for other types and broken data', async () => {
    const { peek } = await openPeek(
      entryFixture({ id: 'x:gadget:thing', type: 'odd-gadget', name: 'Thing', data: '{', rolls: 'nonsense' }),
    );

    expect(peek.getByText('Odd gadget')).toBeInTheDocument();
    expect(peek.getByText('You hurl a mote of fire.')).toBeInTheDocument();
    expect(peek.queryByRole('heading', { name: 'Rolls' })).not.toBeInTheDocument();
  });

  it('rolls through the rule plugin and announces the result', async () => {
    const resolveRoll = vi.fn<PluginHost['resolveRoll']>().mockResolvedValue({ ...attack, outcome: 'success' });
    const { peek, user } = await openPeek(emberDart, { pluginHost: createTestPluginHost({ resolveRoll }) });

    await user.click(await peek.findByRole('button', { name: 'Roll Attack: 1d20' }));

    await waitFor(() => expect(peek.getByRole('status')).toHaveTextContent('Attack 1d20: 17 \u00b7 17 \u00b7 Success'));
    expect(resolveRoll).toHaveBeenCalledWith(
      'dnd-2024@1.0.0',
      { roll: expect.objectContaining({ id: 'attack', stat: 'spellAttack' }) },
      expect.any(Number),
      { locale: 'en' },
    );

    await user.click(peek.getByRole('button', { name: 'Roll Attack damage: 1d10 Fire' }));

    expect(resolveRoll).toHaveBeenLastCalledWith(
      'dnd-2024@1.0.0',
      { roll: expect.objectContaining({ id: 'fire', dice: '1d10' }) },
      expect.any(Number),
      { locale: 'en' },
    );
  });

  it('says when a roll failed', async () => {
    const resolveRoll = vi.fn<PluginHost['resolveRoll']>().mockRejectedValue(new Error('broken'));
    const { peek, user } = await openPeek(emberDart, { pluginHost: createTestPluginHost({ resolveRoll }) });

    await user.click(await peek.findByRole('button', { name: 'Roll Attack: 1d20' }));

    expect(await peek.findByText('Attack could not be rolled. Try again.')).toBeInTheDocument();
  });

  it('shows the rolls as text without a rule plugin', async () => {
    const { peek } = await openPeek(emberDart, { hasPlugin: false });

    expect(await peek.findByText('1d10 Fire')).toBeInTheDocument();
    expect(peek.queryByRole('button', { name: /^Roll/ })).not.toBeInTheDocument();
  });
});
