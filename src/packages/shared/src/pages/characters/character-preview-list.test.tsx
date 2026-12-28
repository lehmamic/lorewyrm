import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, OpenChoice } from '@lorewyrm/plugin-api';

import type { PluginHost } from '../../rule-engine/plugin-host';
import { characterFixture, createFixtureApi, workflowDraftFixture } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';
import { autosaveDelay } from '../../workflows/use-workflow-draft';

const warden = { id: 'lantern-guild:path:warden' };
const draft: CharacterDraft = {
  systemId: 'lantern-guild',
  level: 1,
  values: { nerve: 1, wit: 1, voice: 1, grit: 0, luck: 0, charm: 0 },
  choices: {},
  entries: [warden],
};
const slow = { timeout: autosaveDelay * 4 };

function setUp(stepId: string, state: CharacterDraft, workflowId = 'create', host: Partial<PluginHost> = {}) {
  const rulePlugin = rulePluginFixture(testBundle('lantern-guild'));
  const characters = [
    characterFixture({
      rulePlugin,
      ruleSystem: { __typename: 'RuleSystem', id: 'lantern-guild', name: 'Lantern Guild' },
      currentCampaign: null,
      draft: workflowDraftFixture({ workflowId, stepId, state: JSON.stringify(state) }),
    }),
  ];
  const { onMutation } = createCharacterMutations(characters, draft, rulePlugin);
  const app = renderApp({
    path: '/characters/character-1/workflow',
    fetchGraphQL: createFixtureApi({ characters, onMutation }),
    createPluginHost: () => createTestPluginHost([], host),
  });
  return { ...app, user: userEvent.setup() };
}

const card = () => screen.findByRole('complementary', { name: 'What you already have' });

describe('What the character already has beside the steps of a workflow', () => {
  it('follows every choice and is not on the review step', async () => {
    const { container, user } = setUp('lantern', draft);
    const list = within(await card());

    expect(await list.findByText('Wick trimming')).toBeInTheDocument();
    expect(list.getByText('Boathook').closest('li')).toHaveTextContent(/^BoathookWarden$/);
    expect(list.queryByText('Lockwork')).not.toBeInTheDocument();

    const crafts = await screen.findByRole('group', { name: 'Crafts' });
    await user.click(within(crafts).getByRole('checkbox', { name: 'Lockwork' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Choose' }));
    expect(await list.findByText('Lockwork', {}, slow)).toBeInTheDocument();
    expect(list.getByText('Lockwork').closest('li')).toHaveTextContent(/^LockworkWarden$/);
    await expectNoAxeViolations(container);

    await user.click(within(crafts).getByRole('checkbox', { name: 'Lockwork' }));
    await waitFor(() => expect(list.queryByText('Lockwork')).not.toBeInTheDocument(), slow);

    await user.click(screen.getByRole('button', { name: /Review/ }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Review' })).toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: 'What you already have' })).not.toBeInTheDocument();
  });

  it('names both origins on the way to the next level', async () => {
    setUp(
      'promotion',
      { ...draft, level: 2, entries: [warden, { id: 'lantern-guild:calling:lampwright' }] },
      'level-up',
    );
    const list = within(await card());

    expect((await list.findByText('Wick trimming')).closest('li')).toHaveTextContent(
      /^Wick trimmingWarden, Lampwright$/,
    );
  });

  it('names the feature of a choice that only the plugin offers while it runs', async () => {
    const languages: OpenChoice = {
      key: 'create#languages',
      choice: {
        id: 'languages',
        type: 'pick',
        label: { en: 'Languages' },
        count: 1,
        from: { types: ['craft'] },
        feature: 'lantern-guild:path:tinker',
      },
    };
    setUp('lantern', { ...draft, choices: { [languages.key]: { entries: ['lantern-guild:craft:maps'] } } }, 'create', {
      options: () => Promise.resolve({ choices: [languages] }),
    });
    const list = within(await card());

    await waitFor(() => expect(list.getByText('Map making').closest('li')).toHaveTextContent(/^Map makingTinker$/));
  });

  it('is beside the steps that change choices', async () => {
    setUp('lantern', draft, 'change');

    expect(await within(await card()).findByText('Harbour speech')).toBeInTheDocument();
  });
});
