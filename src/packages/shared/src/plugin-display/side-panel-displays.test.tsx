import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { campaignFixture, characterFixture, createFixtureApi, statblockFixture } from '../test/api-fixtures';
import { findDetails } from '../test/find-details';
import { renderApp } from '../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../test/test-plugin-host';
import { scopeOf, themed, unthemed } from '../test/themed-plugin';

const dnd = testBundleWithPackEntries('dnd-2024');

async function openPeek(name: string, rulePlugin: ReturnType<typeof rulePluginFixture>) {
  const brakka = characterFixture({
    id: 'brakka',
    name: 'Brakka',
    status: 'ACTIVE',
    state: JSON.stringify({ systemId: 'dnd-2024', level: 1, values: {}, choices: {}, entries: [] }),
    draft: null,
    rulePlugin,
  });
  const guard = statblockFixture({
    id: 'guard',
    name: 'Harbour Guard',
    data: JSON.stringify({ cr: '1/2', ac: 14, abilities: { str: { score: 13 } } }),
  });
  const target = (kind: string, targetId: string, targetName: string) => ({
    __typename: 'LinkTarget',
    kind,
    targetId,
    name: targetName,
    aliases: [],
    category: null,
    isCampaignArticle: false,
  });
  const campaign = campaignFixture({
    pitch: 'Brakka meets a Harbour Guard.',
    rulePlugin,
    linkTargets: [target('CHARACTER', 'brakka', 'Brakka'), target('STATBLOCK', 'guard', 'Harbour Guard')],
    characters: [brakka],
    statblocks: [guard],
  });
  const user = userEvent.setup();
  renderApp({
    path: '/campaigns/campaign-1',
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({ campaigns: [campaign] }),
  });
  await user.click(await screen.findByRole('link', { name }));

  return within(await findDetails(name));
}

describe('the side panel with a rule system with a theme', () => {
  it('shows a character sheet in the theme', async () => {
    const peek = await openPeek('Brakka', rulePluginFixture(themed(dnd)));

    expect(scopeOf(await peek.findByRole('region', { name: 'Overview' }))).not.toBeNull();
    expect(scopeOf(peek.getByRole('link', { name: 'Open' }))).toBeNull();
  });

  it('shows a stat block in the theme', async () => {
    const peek = await openPeek('Harbour Guard', rulePluginFixture(themed(dnd)));

    expect(scopeOf(await peek.findByRole('list', { name: 'Abilities' }))).not.toBeNull();
    expect(scopeOf(peek.getByRole('link', { name: 'Open' }))).toBeNull();
  });

  it('has no scope without a theme', async () => {
    const peek = await openPeek('Harbour Guard', rulePluginFixture(unthemed(dnd)));

    expect(scopeOf(await peek.findByRole('list', { name: 'Abilities' }))).toBeNull();
  });
});
