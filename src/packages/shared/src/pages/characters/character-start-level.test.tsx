import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft } from '@lorewyrm/plugin-api';

import {
  campaignFixture,
  characterFixture,
  createFixtureApi,
  ruleSystemsFixture,
  workflowDraftFixture,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';
import { characterForWorkflow, keptChoicesOf } from '../../workflows/local/character-state';

const bundle = testBundle('moss-courier');
const levelUp = bundle.pack.workflows!.find(({ id }) => id === 'level-up')!;
const ruleSystem = { __typename: 'RuleSystem', id: 'moss-courier', name: 'Moss Courier' };
const guided = { ...ruleSystem, status: 'ACTIVE', officialSettings: [], maxStartLevel: 5 };

const first: CharacterDraft = {
  systemId: 'moss-courier',
  level: 1,
  startLevel: 3,
  values: {},
  choices: { 'create#heirloom': { entries: ['moss-courier:heirloom:wax-seal'] } },
  entries: [{ id: 'moss-courier:guild:peat-runners' }],
};
const second = characterForWorkflow(first, levelUp);

function levelDraft(state: CharacterDraft, below: CharacterDraft, stepId = 'training') {
  return workflowDraftFixture({
    workflowId: 'level-up',
    stepId,
    state: JSON.stringify(state),
    kept: JSON.stringify(keptChoicesOf(below, levelUp)),
    previousLevel: JSON.stringify(below),
  });
}

function setUp(draft: ReturnType<typeof workflowDraftFixture>) {
  const rulePlugin = rulePluginFixture(bundle);
  const characters = [
    characterFixture({ rulePlugin, ruleSystem, currentCampaign: null, assignments: [], name: 'Tarn', draft }),
  ];
  const { onMutation, calls } = createCharacterMutations(characters, first, rulePlugin);
  const app = renderApp({
    path: '/characters/character-1/workflow',
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({ characters, onMutation }),
  });
  return { ...app, calls, user: userEvent.setup() };
}

const level = () => screen.getByRole('progressbar', { name: 'Levels of the creation' });

describe('A creation that starts at a higher level', () => {
  it('goes from the first level into the level-up without leaving the page', async () => {
    const { container, user, calls, router } = setUp(
      workflowDraftFixture({ workflowId: 'create', stepId: 'review', state: JSON.stringify(first) }),
    );

    await user.click(await screen.findByRole('button', { name: 'Continue to level 2' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Training' })).toHaveFocus();
    expect(level()).toHaveAttribute('aria-valuetext', 'Level 2 of 3');
    expect(screen.getByRole('heading', { level: 1, name: 'Tarn' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save and close' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/characters/character-1/workflow');
    expect(calls.map(({ name }) => name)).toEqual(['completeCharacterWorkflow']);
    expect(calls[0]!.input).toMatchObject({ level: 1 });
    await expectNoAxeViolations(container);
  });

  it('saves what is open and goes back to the level below', async () => {
    const { user, calls } = setUp(levelDraft(second, first));

    await user.click(await screen.findByRole('radio', { name: /^Fog map/ }));
    await user.click(screen.getByRole('button', { name: 'Back to level 1' }));

    expect(await screen.findByRole('button', { name: 'Continue to level 2' })).toBeInTheDocument();
    expect(level()).toHaveAttribute('aria-valuetext', 'Level 1 of 3');
    expect(calls.map(({ name }) => name)).toEqual(['saveCharacterDraft', 'returnToPreviousLevel']);
    expect(calls[0]!.input.state).toContain('moss-courier:trick:fog-map');
    expect(calls[1]!.input).toMatchObject({ level: 2 });
  });

  it('finishes on the start level', async () => {
    const trained = {
      ...second,
      choices: { ...second.choices, 'level-up#training': { entries: ['moss-courier:trick:fog-map'] } },
    };
    const third = {
      ...characterForWorkflow(trained, levelUp),
      choices: {
        ...characterForWorkflow(trained, levelUp).choices,
        'level-up#training': { entries: ['moss-courier:trick:dry-knots'] },
      },
    };
    const { user, router } = setUp(levelDraft(third, trained, 'review'));

    expect(await screen.findByRole('button', { name: 'Finish' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Continue to level/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Finish' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/characters/character-1'));
  });

  it('shows no level in a creation at the first one', async () => {
    const { startLevel: _, ...single } = first;
    setUp(workflowDraftFixture({ workflowId: 'create', stepId: 'review', state: JSON.stringify(single) }));

    expect(await screen.findByRole('button', { name: 'Finish' })).toBeInTheDocument();
    expect(screen.queryByRole('progressbar', { name: 'Levels of the creation' })).not.toBeInTheDocument();
  });
});

describe('The start level', () => {
  it('is chosen with a rule system that guides through the levels', async () => {
    const { onMutation, calls } = createCharacterMutations([], first, rulePluginFixture(bundle));
    renderApp({
      path: '/characters?new=1',
      createPluginHost: () => createTestPluginHost([]),
      fetchGraphQL: createFixtureApi({
        onMutation,
        onQuery: () => ({ ruleSystems: [guided, ruleSystemsFixture[0]!] }),
      }),
    });
    const user = userEvent.setup();
    const dialog = within(await screen.findByRole('dialog', { name: 'New character' }));

    expect(await dialog.findByRole('spinbutton', { name: 'Start level' })).toHaveValue('1');
    await user.click(dialog.getByRole('button', { name: 'Higher level' }));
    await user.click(dialog.getByRole('button', { name: 'Higher level' }));
    expect(dialog.getByText('The creation of a character goes through every level-up to this level.')).toBeVisible();
    await user.click(dialog.getByRole('button', { name: 'Create character' }));

    await waitFor(() =>
      expect(calls[0]).toEqual({ name: 'startOwnCharacter', input: { ruleSystemId: 'moss-courier', startLevel: 3 } }),
    );
  });

  it('is not asked for with a rule system that does not', async () => {
    renderApp({ path: '/characters?new=1', fetchGraphQL: createFixtureApi() });
    const dialog = within(await screen.findByRole('dialog', { name: 'New character' }));

    expect(await dialog.findByRole('combobox', { name: 'Rule system' })).toBeInTheDocument();
    expect(dialog.queryByRole('spinbutton', { name: 'Start level' })).not.toBeInTheDocument();
  });

  it.each([
    [1, null],
    [4, 'The creation of a character goes through every level-up to this level.'],
    [7, 'The creation of a character goes up to level 5. The level-ups after it start on the character page.'],
  ])('of a campaign on %i says what it means for a new character', async (startLevel, hint) => {
    renderApp({
      path: '/campaigns/campaign-1/settings',
      fetchGraphQL: createFixtureApi({
        onQuery: () => ({ ruleSystems: [guided] }),
        campaigns: [campaignFixture({ ruleSystem, startLevel })],
      }),
    });

    const field = await screen.findByRole('spinbutton', { name: /^Start level/ });
    if (hint) {
      expect(field).toHaveAccessibleDescription(hint);
    } else {
      expect(field).not.toHaveAccessibleDescription();
    }
  });
});
