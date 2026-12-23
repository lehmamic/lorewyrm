import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft } from '@lorewyrm/plugin-api';

import {
  campaignFixture,
  type CharacterFixture,
  characterFixture,
  createFixtureApi,
  type FixtureApiOptions,
  workflowDraftFixture,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';

const page = '/campaigns/campaign-1/characters/character-1';
const dnd = testBundle('dnd-2024');
const rulePlugin = rulePluginFixture(dnd);
const fighter: CharacterDraft = {
  systemId: 'dnd-2024',
  level: 1,
  values: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  choices: {},
  entries: [{ id: 'dnd-2024:class:fighter' }],
};
const hold = (reason: string) => ({
  __typename: 'MigrationHold',
  reason,
  targetVersion: '1.1.0',
  since: '2026-12-01T09:00:00Z',
});
const pending = { __typename: 'RuleSystemUpgrade', fromVersion: '1.0.0', toVersion: '2.0.0' };

function heroFixture(overrides: Partial<CharacterFixture> = {}) {
  return characterFixture({
    name: 'Aria',
    status: 'ACTIVE',
    state: JSON.stringify(fighter),
    draft: null,
    rulePlugin,
    isCalculationOutdated: true,
    calculation: {
      __typename: 'CharacterCalculation',
      pluginVersion: '1.0.0',
      stats: JSON.stringify({ values: { ac: 17 } }),
      rolls: '[]',
    },
    ...overrides,
  });
}

function setUp(path: string, hero: CharacterFixture, onMutation?: FixtureApiOptions['onMutation']) {
  const inCampaign = hero.currentCampaign !== null;
  const characters = [hero];
  const mutations = createCharacterMutations(characters, fighter, rulePlugin);
  const app = renderApp({
    path,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture({ rulePlugin, characters: inCampaign ? characters : [] })],
      characters: inCampaign ? [] : characters,
      onMutation: onMutation ?? mutations.onMutation,
    }),
  });

  return { ...app, calls: mutations.calls, user: userEvent.setup() };
}

describe('A character that could not be converted', () => {
  it('stays playable with the stored values, says why and offers no level-up', async () => {
    const { container, calls } = setUp(page, heroFixture({ migrationHold: hold('FAILED') }));

    expect(
      await screen.findByText('This character could not be converted to version 1.1.0 of the rules'),
    ).toBeInTheDocument();
    expect(await screen.findByRole('tablist')).toBeInTheDocument();
    expect(screen.getByRole('spinbutton', { name: 'Amount' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Level up' })).not.toBeInTheDocument();
    expect(calls.map(({ name }) => name)).not.toContain('refreshCharacterCalculation');
    await expectNoAxeViolations(container);
  });

  it.each([
    ['TAKEN_BACK', 'The change to version 1.1.0 of the rules was taken back'],
    ['WAITING_FOR_BOOK', 'This character is not converted to version 1.1.0 of the rules yet'],
  ])('explains the reason %s', async (reason, title) => {
    setUp(page, heroFixture({ migrationHold: hold(reason) }));

    expect(await screen.findByText(title)).toBeInTheDocument();
  });

  it('keeps an open flow, which can be discarded but not continued', async () => {
    const hero = heroFixture({
      migrationHold: hold('FAILED'),
      draft: workflowDraftFixture({ workflowId: 'level-up', state: JSON.stringify(fighter) }),
    });
    const { router } = setUp(`${page}/workflow`, hero);

    expect(await screen.findByRole('button', { name: 'Discard' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(page);
    expect(screen.queryByRole('link', { name: 'Continue' })).not.toBeInTheDocument();
  });

  it('is marked in the list', async () => {
    setUp('/campaigns/campaign-1/characters', heroFixture({ migrationHold: hold('FAILED') }));

    expect(await screen.findByText('Former rules version')).toBeInTheDocument();
  });
});

describe('A new major version for a character without a campaign', () => {
  const alone = (overrides = {}) =>
    heroFixture({ currentCampaign: null, assignments: [], pendingRuleSystemUpgrade: pending, ...overrides });

  it('is confirmed by the owner', async () => {
    const onMutation = vi.fn((name: string) =>
      name === 'useConfirmCharacterRuleSystemUpgradeMutation'
        ? {
            confirmCharacterRuleSystemUpgrade: {
              character: alone({ pendingRuleSystemUpgrade: null, stateVersion: '2.0.0' }),
              errors: null,
            },
          }
        : { refreshCharacterCalculation: { character: alone(), errors: null } },
    );
    const { user, container } = setUp('/characters/character-1', alone(), onMutation);

    const button = await screen.findByRole('button', { name: 'Change to version 2.0.0' });
    await expectNoAxeViolations(container);
    await user.click(button);

    expect(await screen.findByText('The character now uses version 2.0.0')).toBeInTheDocument();
    expect(onMutation).toHaveBeenCalledWith('useConfirmCharacterRuleSystemUpgradeMutation', {
      id: 'character-1',
      locale: 'en',
    });
  });

  it('is offered to nobody else', async () => {
    setUp('/characters/character-1', alone({ viewerIsOwner: false }));

    expect(await screen.findByRole('heading', { name: 'Aria' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change to version 2.0.0' })).not.toBeInTheDocument();
  });
});

describe('The draft of a flow', () => {
  it('is saved with the version it was made for', async () => {
    const hero = heroFixture({
      status: 'DRAFT',
      state: null,
      name: null,
      stateVersion: '1.0.3',
      draft: workflowDraftFixture({ state: JSON.stringify(fighter) }),
    });
    const { user, calls } = setUp(`${page}/workflow`, hero);

    await user.click(await screen.findByRole('button', { name: 'Next' }));

    await waitFor(() =>
      expect(calls.find(({ name }) => name === 'saveCharacterDraft')?.input).toMatchObject({ stateVersion: '1.0.3' }),
    );
  });
});
