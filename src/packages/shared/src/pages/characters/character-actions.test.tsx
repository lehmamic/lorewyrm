import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RouteObject } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

import { TooltipProvider } from '@lorewyrm/design-system';
import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, CharacterPlay, PluginBundle } from '@lorewyrm/plugin-api';

import type { PlayPatch } from '../../character-sheet/merge-patch';
import { CharacterPeek } from '../../characters/character-peek';
import { Locale } from '../../i18n/locale';
import type { PluginHost } from '../../rule-engine/plugin-host';
import { SideToolsProvider } from '../../side-tools/side-tools-provider';
import { campaignFixture, type CharacterFixture, characterFixture, createFixtureApi } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';

const path = '/campaigns/campaign-1/characters/character-1';
const watch = testBundleWithPackEntries('cinder-watch');
const warden: CharacterDraft = {
  systemId: 'cinder-watch',
  level: 1,
  values: { might: 2, quickness: 1 },
  choices: {
    'cinder-watch:calling:warden#drills': { entries: ['cinder-watch:tool:fire-hook', 'cinder-watch:tool:sling'] },
    'create#watchword': { options: ['steady'] },
    'create#home': { options: ['tower'] },
  },
  entries: [{ id: 'cinder-watch:calling:warden' }],
};

type SetUp = {
  character?: Partial<CharacterFixture>;
  play?: CharacterPlay;
  search?: string;
  locale?: Locale;
  bundle?: PluginBundle;
  routes?: RouteObject[];
};

function setUp({ character, play = {}, search = '', locale, bundle = watch, routes }: SetUp = {}) {
  const rulePlugin = rulePluginFixture(bundle);
  const characters = [
    characterFixture({
      name: 'Aria',
      status: 'ACTIVE',
      state: JSON.stringify(warden),
      draft: null,
      play: JSON.stringify(play),
      ruleSystem: { __typename: 'RuleSystem', id: 'cinder-watch', name: 'Cinder Watch' },
      rulePlugin,
      ...character,
    }),
  ];
  const { onMutation, calls, fail } = createCharacterMutations(characters, warden, rulePlugin);
  const plugin = createTestPluginHost([bundle]);
  const options = vi.fn<PluginHost['options']>((...call) => plugin.options(...call));
  const app = renderApp({
    path: `${path}${search}`,
    locale,
    routes,
    createPluginHost: () => createTestPluginHost([bundle], { options }),
    fetchGraphQL: createFixtureApi({
      campaigns: [
        campaignFixture({
          ruleSystem: { __typename: 'RuleSystem', id: 'cinder-watch', name: 'Cinder Watch' },
          rulePlugin,
          characters,
        }),
      ],
      onMutation,
    }),
  });
  const inputsOf = <T,>(mutation: string) =>
    calls.filter(({ name }) => name === mutation).map(({ input }) => input as T);
  const patches = () =>
    inputsOf<{ patch: string }>('changeCharacterPlay').map(({ patch }) => JSON.parse(patch) as PlayPatch);
  const changes = () =>
    inputsOf<{ key: string; selection: string }>('changeCharacterChoice').map(({ key, selection }) => ({
      key,
      selection: JSON.parse(selection) as unknown,
    }));
  return { ...app, user: userEvent.setup(), calls, fail, options, patches, changes };
}

const action = (name: string) => screen.findByRole('listitem', { name });
const filters = () => within(screen.getByRole('radiogroup', { name: 'Filter actions' })).getAllByRole('radio');

describe('The actions of a character', () => {
  it('shows rolls, damage, properties and the explanation of every action', async () => {
    const { container } = setUp();

    const hook = await action('Fire hook');
    expect(within(hook).getByText('+4')).toBeInTheDocument();
    expect(within(hook).getByText('1d8+3')).toBeInTheDocument();
    expect(within(hook).getByText(/two hands/)).toBeInTheDocument();
    expect(within(hook).getByText(/Trick: drag the target/)).toBeInTheDocument();
    expect(within(await action('Keep low')).queryByRole('term')).not.toBeInTheDocument();
    expect(within(await action('Smoke pot')).getByText(/^DC \d+ Quickness$/)).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('filters the actions and keeps the filter in the URL', async () => {
    const { user, router } = setUp();
    await action('Fire hook');

    expect(filters().map((chip) => chip.textContent)).toEqual([
      'All',
      'Attack',
      'Action',
      'Bonus action',
      'Reaction',
      'Other',
      'Limited use',
    ]);

    await user.click(screen.getByRole('radio', { name: 'Reaction' }));
    expect(router.state.location.search).toBe('?actions=group-reaction');
    expect(screen.getByRole('listitem', { name: 'Riposte' })).toBeInTheDocument();
    expect(screen.queryByRole('listitem', { name: 'Fire hook' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Reaction' }));
    expect(screen.getByRole('radio', { name: 'Reaction' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'All' }));
    expect(router.state.location.search).toBe('');
  });

  it.each(['?actions=group-song', '?actions='])('shows all actions for %s', async (search) => {
    setUp({ search });

    expect(await action('Fire hook')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'All' })).toBeChecked();
  });

  it('opens with the filter of the URL', async () => {
    setUp({ search: '?actions=limited' });

    expect(await action('Smoke pot')).toBeInTheDocument();
    expect(screen.queryByRole('listitem', { name: 'Fire hook' })).not.toBeInTheDocument();
  });

  it('ticks off a use that two actions and the resource list share', async () => {
    const { user, patches } = setUp();

    await user.click(within(await action('Rally')).getByRole('checkbox', { name: 'Breath: use 1' }));

    const whistle = await action('Whistle code');
    expect(within(whistle).getByRole('group', { name: 'Breath: 2 of 3 left · Breather' })).toBeInTheDocument();
    expect(screen.getAllByRole('group', { name: 'Breath: 2 of 3 left · Breather' })).toHaveLength(3);
    await waitFor(() => expect(patches()).toEqual([{ used: { breath: 1 } }]));
  });

  it('changes nothing for someone who may not edit', async () => {
    setUp({ character: { viewerCanEdit: false } });

    const rally = await action('Rally');
    expect(within(rally).queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change choices' })).not.toBeInTheDocument();
  });

  it('shows the used uses in the side panel, without anything to change', async () => {
    setUp({
      play: { used: { breath: 1 } },
      routes: [
        {
          path: '*',
          element: (
            <TooltipProvider>
              <SideToolsProvider tools={[]}>
                <CharacterPeek id="character-1" campaignId="campaign-1" />
              </SideToolsProvider>
            </TooltipProvider>
          ),
        },
      ],
    });

    const rally = await action('Rally');
    expect(within(rally).getByText('2 of 3 left · Breather')).toBeInTheDocument();
    expect(within(rally).queryByRole('checkbox')).not.toBeInTheDocument();
  });
});

const drills = 'Drilled tools';

async function dialog(name: string) {
  return within(await screen.findByRole('dialog', { name: `Change ${name}` }));
}

describe('Changing a choice', () => {
  it('offers the marked choices after their rest only, and takes the offer back with the rest', async () => {
    const { user } = setUp({ play: { used: { breath: 1 } } });
    await screen.findByRole('button', { name: 'Change choices' });

    await user.click(screen.getByRole('button', { name: 'Breather' }));
    expect(await screen.findByRole('button', { name: 'Change Watchword' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: `Change ${drills}` })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.queryByRole('button', { name: 'Change Watchword' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: "Night's rest" }));
    expect(await screen.findByRole('button', { name: `Change ${drills}` })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Change Watchword' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: `Keep ${drills}` }));
    expect(screen.queryByRole('button', { name: `Change ${drills}` })).not.toBeInTheDocument();
  });

  it('saves the new choice, follows it on the sheet and undoes it', async () => {
    const { user, changes } = setUp();

    await user.click(await screen.findByRole('button', { name: 'Change choices' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Watchword' }));
    const shown = await dialog('Watchword');
    expect(shown.getByText(/normally changes after: Breather/)).toBeInTheDocument();
    await user.click(await shown.findByRole('radio', { name: /Keen/ }));
    await user.click(shown.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('You steady one ally with a calm word.')).toBeInTheDocument();

    const toast = (await screen.findByText('Watchword changed')).closest('li')!;
    await user.click(within(toast).getByRole('button', { name: 'Undo' }));
    expect(await screen.findByText('You steady two allies with a calm word.')).toBeInTheDocument();
    expect(changes()).toEqual([
      { key: 'create#watchword', selection: { options: ['keen'] } },
      { key: 'create#watchword', selection: { options: ['steady'] } },
    ]);
  });

  it('shows what the rule system refuses at the choice and saves nothing', async () => {
    const { user, changes } = setUp();

    await user.click(await screen.findByRole('button', { name: 'Change choices' }));
    await user.click(await screen.findByRole('menuitem', { name: drills }));
    const shown = await dialog(drills);
    await user.click(await shown.findByRole('checkbox', { name: /Fire hook/ }));
    await user.click(shown.getByRole('button', { name: 'Save' }));

    expect(await shown.findByText('Drill exactly two tools.')).toBeInTheDocument();
    expect(changes()).toEqual([]);
  });

  it('keeps the dialog and its input when the server refuses', async () => {
    const { user, fail } = setUp();
    fail.set('changeCharacterChoice', 'The server refuses this.');

    await user.click(await screen.findByRole('button', { name: 'Change choices' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Watchword' }));
    const shown = await dialog('Watchword');
    await user.click(await shown.findByRole('radio', { name: /Keen/ }));
    await user.click(shown.getByRole('button', { name: 'Save' }));

    expect(await shown.findByText('The server refuses this.')).toBeInTheDocument();
    expect(shown.getByRole('radio', { name: /Keen/ })).toBeChecked();
  });

  it.each<[string, Partial<CharacterFixture>]>([
    [
      'an open draft',
      {
        draft: {
          __typename: 'WorkflowDraft',
          workflowId: 'level-up',
          stepId: 'review',
          state: JSON.stringify(warden),
          kept: null,
        },
      },
    ],
    ['a dead character', { status: 'DEAD' }],
  ])('offers no change with %s', async (_, character) => {
    const { options } = setUp({ character });

    await action('Fire hook');

    expect(screen.queryByRole('button', { name: 'Change choices' })).not.toBeInTheDocument();
    expect(options).not.toHaveBeenCalled();
  });

  it('offers no choice of a step that is hidden for the character', async () => {
    const workflows = watch.pack.workflows!.map((workflow) => ({
      ...workflow,
      steps: workflow.steps.map((step) =>
        step.id === 'habits' ? { ...step, when: { value: 'level', min: 2 } } : step,
      ),
    }));
    const { user } = setUp({ bundle: { ...watch, pack: { ...watch.pack, workflows } } });

    await user.click(await screen.findByRole('button', { name: 'Change choices' }));

    expect(await dialog(drills)).toBeDefined();
    expect(screen.queryByRole('menuitem', { name: 'Watchword' })).not.toBeInTheDocument();
  });

  it('does not ask a plugin of an earlier version for its options', async () => {
    const { options } = setUp({ bundle: { ...watch, manifest: { ...watch.manifest, api: '1.22' } } });

    await action('Fire hook');

    expect(options).not.toHaveBeenCalled();
  });

  it('speaks German', async () => {
    const { user, container } = setUp({ locale: Locale.German });

    await user.click(await screen.findByRole('button', { name: 'Wahl ändern' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Losung' }));
    const shown = within(await screen.findByRole('dialog', { name: 'Losung ändern' }));
    await shown.findByRole('radio', { name: /Wachsam/ });
    expect(screen.getByRole('radio', { name: 'Begrenzt nutzbar', hidden: true })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Andere', hidden: true })).toBeInTheDocument();
    await expectNoAxeViolations(container.ownerDocument.body);
  });

  it('gives the keyboard back to the button that opened the dialog', async () => {
    const { user } = setUp();
    const button = await screen.findByRole('button', { name: 'Change choices' });

    button.focus();
    await user.keyboard('{Enter}');
    await screen.findByRole('menuitem', { name: 'Watchword' });
    await user.keyboard('{Enter}');
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');

    await waitFor(() => expect(button).toHaveFocus());

    await user.click(screen.getByRole('button', { name: 'Breather' }));
    const offered = await screen.findByRole('button', { name: 'Change Watchword' });
    offered.focus();
    await user.keyboard('{Enter}');
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');

    await waitFor(() => expect(offered).toHaveFocus());

    await user.keyboard('{Enter}');
    const shown = await dialog('Watchword');
    await user.click(await shown.findByRole('radio', { name: /Keen/ }));
    await user.click(shown.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(button).toHaveFocus());
  });
});
