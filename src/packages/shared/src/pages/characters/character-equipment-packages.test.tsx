import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft } from '@lorewyrm/plugin-api';

import { characterFixture, createFixtureApi, workflowDraftFixture } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';
import { autosaveDelay } from '../../workflows/use-workflow-draft';

const traveller: CharacterDraft = {
  systemId: 'drift-caravan',
  level: 1,
  values: { stamina: 3 },
  choices: {},
  entries: [{ id: 'drift-caravan:role:drover' }, { id: 'drift-caravan:home:dune' }],
};
const slow = { timeout: autosaveDelay * 4 };

function setUp(state: CharacterDraft, stepId = 'gear') {
  const rulePlugin = rulePluginFixture(testBundleWithPackEntries('drift-caravan'));
  const characters = [
    characterFixture({
      rulePlugin,
      name: 'Ada',
      currentCampaign: null,
      assignments: [],
      ruleSystem: { __typename: 'RuleSystem', id: 'drift-caravan', name: 'Drift Caravan' },
      draft: workflowDraftFixture({ stepId, state: JSON.stringify(state) }),
    }),
  ];
  const { onMutation, calls } = createCharacterMutations(characters, traveller, rulePlugin);
  const app = renderApp({
    path: '/characters/character-1/workflow',
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({ campaigns: [], characters, onMutation }),
  });
  const lastState = () => {
    const saved = calls.filter(({ name }) => name === 'saveCharacterDraft').at(-1);
    return saved ? (JSON.parse(saved.input.state!) as CharacterDraft) : null;
  };

  return { ...app, user: userEvent.setup(), lastState };
}

describe('Starting packages in the equipment step', () => {
  it('shows a block for each entry with the contents of every package', async () => {
    const { container } = setUp(traveller);

    const role = await screen.findByRole('region', { name: 'Drover' });
    expect(screen.getByRole('region', { name: 'Dune camp' })).toBeInTheDocument();
    const road = within(role).getByRole('radio', { name: 'Road package' });
    expect(road).toHaveAccessibleDescription(/^Rope ×2, Awl ?, Tool of your craft, 15 MK$/);
    expect(within(role).getByRole('radio', { name: '80 MK' })).toHaveAccessibleDescription(
      'No goods, buy your own on the road.',
    );
    expect(screen.queryByText(/Starting money/)).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('asks a choice of a package at the package and sums the coins', async () => {
    const { container, user, lastState } = setUp({
      ...traveller,
      choices: { 'drift-caravan:role:drover#craft': { entries: ['drift-caravan:tool:chisel'] } },
    });
    const role = await screen.findByRole('region', { name: 'Drover' });
    const home = screen.getByRole('region', { name: 'Dune camp' });

    await user.click(within(role).getByRole('radio', { name: 'Road package' }));
    // The craft already names the tool, so it is not asked a second time.
    await waitFor(() =>
      expect(within(role).getByRole('radio', { name: 'Road package' })).toHaveAccessibleDescription(
        /^Rope ×2, Awl ?, Tool of your craft \(as already chosen\), 15 MK$/,
      ),
    );
    expect(screen.queryByRole('group', { name: 'Tool of your craft' })).not.toBeInTheDocument();

    await user.click(within(home).getByRole('radio', { name: 'Dune bundle' }));
    const instrument = await within(home).findByRole('group', { name: 'Instrument' });
    await user.click(within(instrument).getByRole('radio', { name: 'Hand drum' }));

    await waitFor(() =>
      expect(within(home).getByRole('radio', { name: 'Dune bundle' })).toHaveAccessibleDescription(
        /^Waterskin ×2, Bedroll ?, Hand drum ?, 14 MK$/,
      ),
    );
    expect(screen.getByText(/Starting money/)).toHaveTextContent(
      'Starting money: 29 MK (Drover 15 MK, Dune camp 14 MK)',
    );
    await waitFor(
      () =>
        expect(lastState()?.choices).toMatchObject({
          'drift-caravan:home:dune#kit': { options: ['a'] },
          'drift-caravan:home:dune#kit-instrument': { entries: ['drift-caravan:tool:hand-drum'] },
        }),
      slow,
    );
    await expectNoAxeViolations(container);

    await user.click(within(home).getByRole('radio', { name: '50 MK' }));
    expect(within(home).queryByRole('group', { name: 'Instrument' })).not.toBeInTheDocument();
    expect(screen.getByText(/Starting money/)).toHaveTextContent(
      'Starting money: 65 MK (Drover 15 MK, Dune camp 50 MK)',
    );
  });

  it('moves through a choice inside a package with the keyboard without leaving the package', async () => {
    const { user, lastState } = setUp(traveller);
    const home = await screen.findByRole('region', { name: 'Dune camp' });
    await user.click(within(home).getByRole('radio', { name: 'Dune bundle' }));
    const instrument = await within(home).findByRole('group', { name: 'Instrument' });
    await user.click(within(instrument).getByRole('radio', { name: 'Bone flute' }));

    await user.keyboard('{ArrowDown>}{/ArrowDown}');

    await waitFor(() => expect(within(instrument).getByRole('radio', { name: 'Hand drum' })).toBeChecked());
    expect(within(home).getByRole('radio', { name: 'Dune bundle' })).toBeChecked();
    await waitFor(
      () =>
        expect(lastState()?.choices).toMatchObject({
          'drift-caravan:home:dune#kit': { options: ['a'] },
          'drift-caravan:home:dune#kit-instrument': { entries: ['drift-caravan:tool:hand-drum'] },
        }),
      slow,
    );
  });

  it('keeps the other equipment to choose and equip', async () => {
    const { user, lastState } = setUp(traveller);

    await user.click(await screen.findByRole('checkbox', { name: 'Whistle' }));

    await waitFor(() => expect(lastState()?.entries).toContainEqual({ id: 'drift-caravan:gear:whistle' }), slow);
    expect(screen.getByRole('checkbox', { name: 'Whistle: equipped' })).toBeInTheDocument();
  });
});

describe('The overview of a creation', () => {
  const chosen: CharacterDraft['choices'] = {
    'drift-caravan:role:drover#craft': { entries: ['drift-caravan:tool:chisel'] },
    'drift-caravan:role:drover#kit': { options: ['a'] },
    'drift-caravan:home:dune#kit': { options: ['coins'] },
  };

  it('names each step with open choices, leads there and saves the draft', async () => {
    const { container, user } = setUp({ ...traveller, choices: {} }, 'review');

    const notice = (await screen.findByText('Still open before you can finish')).closest<HTMLElement>('[role=status]')!;
    const open = await within(notice).findByRole('button', { name: /^Gear 2 open/ });
    expect(within(notice).getByRole('button', { name: /^Role 1 open Craft tool: choose one/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Finish' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save and close' })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(open);
    expect(screen.getByRole('heading', { level: 2, name: 'Gear' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Save and close' })).toBeInTheDocument();
  });

  it('leaves the creation with the saved draft', async () => {
    const { user, router } = setUp(traveller, 'review');

    await user.click(await screen.findByRole('button', { name: 'Save draft' }));

    await waitFor(() => expect(router.state.location.pathname).not.toContain('workflow'));
  });

  it('shows the values and what was received from where, and finishes', async () => {
    const { container } = setUp({ ...traveller, choices: chosen }, 'review');

    expect(await screen.findByRole('button', { name: 'Finish' })).toBeInTheDocument();
    expect(await screen.findByText('Everything is chosen')).toBeInTheDocument();
    const received = await screen.findByRole('region', { name: 'What you receive' });
    expect(received).toHaveTextContent('Starting money: 65 MK (Drover 15 MK, Dune camp 50 MK)');
    await waitFor(() => expect(received).toHaveTextContent(/Rope ×2\s*from Drover/));
    expect(received).toHaveTextContent(/Herd sense\s*from Drover/);
    expect(received).toHaveTextContent(/Water finding\s*from Dune camp/);
    expect(received).toHaveTextContent(/Chisel\s*from Drover/);
    expect(screen.queryByText('Already yours')).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
