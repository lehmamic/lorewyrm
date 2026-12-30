import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, PluginBundle, PluginPack } from '@lorewyrm/plugin-api';

import { characterFixture, createFixtureApi } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';

const ledger: CharacterDraft = {
  systemId: 'salt-ledger',
  level: 1,
  values: { grit: 2 },
  choices: {},
  entries: [{ id: 'salt-ledger:kin:pitfolk' }],
};

const notice = () => screen.findByRole('status', { name: 'Something is still to choose' });
const choose = async () => within(await notice()).findByRole('button', { name: 'Choose Birth tide' });

const bundle = testBundleWithPackEntries('salt-ledger');

// The same ledger, where a long rest allows another tide.
function bundleWithRest(): PluginBundle {
  const { pack } = bundle;
  const workflows = pack.workflows!.map((workflow) => ({
    ...workflow,
    steps: workflow.steps.map((step) => ({
      ...step,
      choices: step.choices?.map((choice) => (choice.id === 'tide' ? { ...choice, changeAt: ['long'] } : choice)),
    })),
  })) as typeof pack.workflows;
  const sheet: PluginPack['sheet'] = {
    ...pack.sheet!,
    rests: [{ id: 'long', label: { en: 'Long rest' }, recharge: [] }],
  };
  return { ...bundle, pack: { ...pack, workflows, sheet } };
}

function setUp({ choices = ledger.choices, viewerCanEdit = true, plugin = bundle } = {}) {
  const state = JSON.stringify({ ...ledger, choices });
  const rulePlugin = rulePluginFixture(plugin);
  const characters = [
    characterFixture({
      name: 'Aria',
      status: 'ACTIVE',
      state,
      draft: null,
      rulePlugin,
      currentCampaign: null,
      assignments: [],
      viewerCanEdit,
      ruleSystem: { __typename: 'RuleSystem', id: 'salt-ledger', name: 'Salt Ledger' },
    }),
  ];
  const { onMutation, calls } = createCharacterMutations(characters, ledger, rulePlugin);
  const app = renderApp({
    path: '/characters/character-1',
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({ campaigns: [], characters, onMutation }),
  });

  return { ...app, user: userEvent.setup(), calls };
}

describe('A required choice that a finished character never made', () => {
  it('is named at the top of the sheet and is chosen for good', async () => {
    const { container, user, calls } = setUp();

    const open = await choose();
    expect(screen.queryByRole('button', { name: /Keepsake/ })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(open);
    const dialog = await screen.findByRole('dialog', { name: 'Choose Birth tide' });
    await user.click(await within(dialog).findByRole('radio', { name: 'Flood' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(calls.filter(({ name }) => name === 'changeCharacterChoices').map(({ input }) => input)).toEqual([
        expect.objectContaining({ changes: [{ key: 'create#tide', selection: '{"options":["flood"]}' }] }),
      ]),
    );
    expect(await screen.findByText('Birth tide chosen')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument();
  });

  it('is announced as final, unless a rest allows a change', async () => {
    const final = /You cannot change it on the sheet afterwards\.$/;
    const { user, unmount } = setUp();
    await user.click(await choose());
    expect(await screen.findByRole('dialog')).toHaveAccessibleDescription(final);
    unmount();

    setUp({ plugin: bundleWithRest() });
    await user.click(await choose());
    expect(await screen.findByRole('dialog')).toHaveAccessibleDescription(
      'Your new choice applies as soon as you save it.',
    );
  });

  it('saves nothing while nothing is picked', async () => {
    const { user, calls } = setUp();

    await user.click(await choose());
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('radio', { name: 'Flood' });
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(calls).toEqual([]);
  });

  it.each([
    ['once it is made', { choices: { 'create#tide': { options: ['ebb'] } } }],
    ['to a viewer who cannot change the character', { viewerCanEdit: false }],
  ])('is not asked %s', async (_, options) => {
    setUp(options);

    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Aria' })).toBeInTheDocument());
    await expect(screen.findByRole('button', { name: 'Choose Birth tide' }, { timeout: 500 })).rejects.toThrow();
  });
});
