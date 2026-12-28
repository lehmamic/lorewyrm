import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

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

function setUp(
  stepId: string,
  state: CharacterDraft,
  workflowId = 'create',
  host: Partial<PluginHost> = {},
  character: Parameters<typeof characterFixture>[0] = {},
) {
  const rulePlugin = rulePluginFixture(testBundle('lantern-guild'));
  const characters = [
    characterFixture({
      rulePlugin,
      ruleSystem: { __typename: 'RuleSystem', id: 'lantern-guild', name: 'Lantern Guild' },
      currentCampaign: null,
      draft: workflowDraftFixture({ workflowId, stepId, state: JSON.stringify(state) }),
      ...character,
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

describe('What the overview says a character receives', () => {
  const pickSet: OpenChoice = {
    key: 'create#tongue',
    choice: {
      id: 'tongue',
      type: 'pick',
      label: { en: 'Tool' },
      count: 1,
      from: { types: ['tool'] },
      feature: 'lantern-guild:path:seer',
    },
  };
  const overview = () => screen.findByRole('region', { name: 'What you receive' });

  it('also lists the preview sections of the workflow, each entry once', async () => {
    const { container } = setUp('review', draft);
    const list = await overview();

    await waitFor(() =>
      expect(within(list).getByText('Night oath').closest('li')).toHaveTextContent(/^Night oath from Warden$/),
    );
    expect(within(list).getAllByText('Wick trimming')).toHaveLength(1);
    expect(within(list).getAllByText('Boathook')).toHaveLength(1);
    await expectNoAxeViolations(container);
  });

  it('names the feature of a choice of the workflow', async () => {
    setUp('review', { ...draft, choices: { [pickSet.key]: { entries: ['lantern-guild:tool:pick-set'] } } }, 'create', {
      options: () => Promise.resolve({ choices: [pickSet] }),
    });
    const list = await overview();

    await waitFor(() =>
      expect(within(list).getByText('Pick set').closest('li')).toHaveTextContent(/^Pick set from Seer$/),
    );
  });

  it('names what the game master added', async () => {
    setUp(
      'review',
      { ...draft, entries: [{ id: 'lantern-guild:path:tinker' }] },
      'create',
      {},
      {
        additions: [
          { entryId: 'lantern-guild:tool:pick-set', role: null, note: null, isFromGameMaster: true },
          { entryId: 'lantern-guild:craft:maps', role: null, note: null, isFromGameMaster: true },
        ],
      },
    );
    const list = await overview();

    await waitFor(() =>
      expect(within(list).getByText('Pick set').closest('li')).toHaveTextContent(
        /^Pick set from Tinker · From the game master$/,
      ),
    );
    expect(within(list).getByText('Map making').closest('li')).toHaveTextContent(/^Map making From the game master$/);
  });

  const promoted = { ...draft, level: 2, entries: [warden, { id: 'lantern-guild:calling:lampwright' }] };

  it('lists only what is new on the way to the next level', async () => {
    const maps = { id: 'lantern-guild:craft:maps' };
    setUp(
      'review',
      { ...promoted, entries: [...promoted.entries, maps] },
      'level-up',
      {},
      { state: JSON.stringify(draft) },
    );
    const list = await overview();

    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(1));
    expect(within(list).getByRole('listitem')).toHaveTextContent(/^Map making/);
  });

  it('is left out when a level brings nothing new', async () => {
    const deriveStats = vi.fn(createTestPluginHost([testBundle('lantern-guild')]).deriveStats);
    setUp('review', promoted, 'level-up', { deriveStats }, { state: JSON.stringify(draft) });

    expect(await screen.findByRole('region', { name: 'Calling' })).toHaveTextContent('Lampwright');
    await waitFor(() =>
      expect(deriveStats).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ level: 1 }),
        expect.anything(),
      ),
    );
    await Promise.all(deriveStats.mock.results.map(({ value }) => value as Promise<unknown>));
    expect(screen.queryByRole('region', { name: 'What you receive' })).not.toBeInTheDocument();
  });
});
