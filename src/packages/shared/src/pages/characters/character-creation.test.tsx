import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@dm-tool/design-system/testing';
import type { CharacterDraft } from '@dm-tool/system-api';

import {
  campaignFixture,
  characterCampaignFixture,
  type CharacterFixture,
  characterFixture,
  createFixtureApi,
  workflowDraftFixture,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import {
  characterOptions,
  lampKeeperId,
  lockedBackground,
  reedGuardId,
  tideWatcherId,
} from '../../test/character-options';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';
import { autosaveDelay } from '../../workflows/use-workflow-draft';

const empty: CharacterDraft = {
  systemId: 'dnd-2024',
  level: 1,
  values: { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 },
  choices: {},
  entries: [],
};
const guard: CharacterDraft = { ...empty, entries: [{ id: reedGuardId }] };
const inCampaign = '/campaigns/campaign-1/characters/character-1/workflow';
const anywhere = '/characters/character-1/workflow';
const slow = { timeout: autosaveDelay * 4 };

type Options = {
  path?: string;
  character?: Partial<CharacterFixture>;
  onQuery?: (name: string, variables: Record<string, unknown>) => Record<string, unknown>;
};

function setUp(stepId: string, state: CharacterDraft, { path = inCampaign, character = {}, onQuery }: Options = {}) {
  const rulePlugin = rulePluginFixture(testBundle('dnd-2024'));
  const characters = [
    characterFixture({
      rulePlugin,
      draft: workflowDraftFixture({ workflowId: 'create', stepId, state: JSON.stringify(state) }),
      ...character,
    }),
  ];
  const { onMutation, calls, fail } = createCharacterMutations(characters, empty, rulePlugin);
  const asked: { name: string; campaignId: unknown }[] = [];
  const compendium = characterOptions();
  const app = renderApp({
    path,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture({ rulePlugin, characters })],
      characters,
      compendium,
      onMutation,
      onQuery: (name, variables) => {
        if (name.startsWith('loadRuleEntries')) {
          asked.push({ name, campaignId: variables.campaignId });
        }
        const ids = variables.ids as string[] | undefined;
        return {
          ...(ids?.includes(tideWatcherId)
            ? {
                compendiumEntriesByIds: [...compendium, lockedBackground].filter((entry) => ids.includes(entry.id)),
              }
            : {}),
          ...onQuery?.(name, variables),
        };
      },
    }),
  });
  const lastState = () => {
    const saves = calls.filter(({ name }) => name === 'saveCharacterDraft');
    return saves.length > 0 ? (JSON.parse(saves.at(-1)!.input.state!) as CharacterDraft) : null;
  };

  return { ...app, user: userEvent.setup(), asked, fail, lastState };
}

const preview = () => screen.getByRole('complementary', { name: 'Your character' });

describe('Creating a character with compendium entries', () => {
  it('offers the open options with their text and calculates with them', async () => {
    const { container, user, asked } = setUp('class', empty);

    expect(await screen.findByRole('radio', { name: 'Reed Guard' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Fighter' })).toBeInTheDocument();
    expect(preview()).toHaveTextContent('The values appear here after your first choice.');

    await user.click(screen.getByRole('radio', { name: 'Reed Guard' }));

    const chosen = screen.getByRole('region', { name: 'Reed Guard' });
    expect(within(chosen).getByText('story')).toBeInTheDocument();
    await waitFor(() => expect(preview()).toHaveTextContent(/Hit points\D*11/i));
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('radio', { name: 'Reed Seer' }));
    await waitFor(() => expect(preview()).toHaveTextContent(/Hit points\D*5/i));
    expect(preview()).toHaveTextContent(/Spell save DC\D*9/i);
    expect(asked.every(({ campaignId }) => campaignId === 'campaign-1')).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Origin: Background' })).toBeInTheDocument();
  });

  it.each([
    ['without a campaign', null],
    ['in a campaign the viewer cannot open', characterCampaignFixture({ viewerCanOpen: false })],
  ])('asks for the free options %s', async (_, currentCampaign) => {
    const { asked } = setUp('class', empty, { path: anywhere, character: { currentCampaign } });

    expect(await screen.findByRole('radio', { name: 'Reed Guard' })).toBeInTheDocument();
    expect(asked.length).toBeGreaterThan(0);
    expect(asked.every(({ campaignId }) => campaignId === null)).toBe(true);
  });

  it('asks for the campaign of the character on the route without a campaign', async () => {
    const { asked } = setUp('class', empty, { path: anywhere });

    expect(await screen.findByRole('radio', { name: 'Reed Guard' })).toBeInTheDocument();
    expect(asked.every(({ campaignId }) => campaignId === 'campaign-1')).toBe(true);
  });

  it('opens the details of an option without choosing it', async () => {
    const { user } = setUp('class', empty, { path: anywhere, character: { currentCampaign: null } });

    await user.click(await screen.findByRole('button', { name: 'Details of Reed Seer' }));

    const details = await screen.findByRole('dialog', { name: 'Reed Seer' });
    expect(await within(details).findByText('story')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Details of Fighter' })).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(await screen.findByRole('radio', { name: 'Reed Seer' })).not.toBeChecked();
  });

  it('keeps a locked choice visible without its text and never offers it', async () => {
    const { container, user } = setUp('background', {
      ...guard,
      entries: [...guard.entries, { id: tideWatcherId }],
    });

    const chosen = await screen.findByRole('region', { name: 'Tide Watcher' });
    expect(chosen).toHaveTextContent('Tide Watcher is no longer open here');
    expect(screen.queryByRole('radio', { name: 'Tide Watcher' })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(await screen.findByRole('radio', { name: 'Lamp Keeper' }));
    expect(screen.queryByText(/no longer open/)).not.toBeInTheDocument();
  });

  it('shows the choices of a background and its feat and drops them with another background', async () => {
    const { user, lastState } = setUp('background', guard);

    await user.click(await screen.findByRole('radio', { name: 'Lamp Keeper' }));
    expect(await screen.findByRole('group', { name: 'Ability bonus' })).toBeInTheDocument();
    const charm = await screen.findByRole('group', { name: 'Lucky charm' });
    await user.click(within(charm).getByRole('radio', { name: 'Coin' }));
    await waitFor(
      () => expect(lastState()?.choices).toEqual({ 'dnd-2024:feat:steady-hands#charm': { options: ['coin'] } }),
      slow,
    );
    expect(lastState()?.entries).toContainEqual({ id: lampKeeperId });

    await user.click(screen.getByRole('radio', { name: 'Soldier' }));
    await waitFor(() => expect(lastState()?.choices).toEqual({}), slow);
  });

  it('shows what is in a package and wears its armor', async () => {
    const { container, user } = setUp('equipment', guard);

    const packageA = await screen.findByRole('radio', { name: /Package A/ });
    await waitFor(() => expect(packageA).toHaveTextContent('Chain Mail, Reed Spear ×3, 4 GP'));
    expect(screen.getByRole('radio', { name: /Package B/ })).toHaveTextContent('90 GP');
    expect(await screen.findByRole('region', { name: 'More equipment' })).toHaveTextContent('Leather');
    await expectNoAxeViolations(container);

    await user.click(packageA);
    await waitFor(() => expect(preview()).toHaveTextContent(/Armor Class\D*16/));
  });

  it('starts over when the method for the ability scores changes', async () => {
    const { user, lastState } = setUp('abilities', guard);

    await user.click(await screen.findByRole('radio', { name: 'Point buy' }));
    await user.click(await screen.findByRole('button', { name: 'Increase Strength' }));
    await waitFor(() => expect(lastState()?.values.str).toBe(9), slow);

    await user.click(screen.getByRole('radio', { name: 'Standard array' }));
    await waitFor(
      () =>
        expect(lastState()).toMatchObject({
          values: { str: 8 },
          choices: { 'create#ability-method': { options: ['standard-array'] } },
        }),
      slow,
    );
    expect(Object.keys(lastState()!.choices)).toEqual(['create#ability-method']);
    expect(await screen.findByRole('group', { name: 'Standard array' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Point buy' })).not.toBeInTheDocument();
  });

  it('keeps the name and the details', async () => {
    const { container, user, lastState } = setUp('details', guard);

    await user.type(await screen.findByRole('textbox', { name: 'Character name' }), 'Aria');
    await user.type(screen.getByRole('textbox', { name: 'Appearance' }), 'Tall');
    await user.click(screen.getByRole('combobox', { name: 'Alignment' }));
    await user.click(await screen.findByRole('option', { name: 'Neutral Good' }));
    await waitFor(
      () => expect(lastState()?.data).toEqual({ details: { appearance: 'Tall', alignment: 'neutral-good' } }),
      slow,
    );
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('combobox', { name: 'Alignment' }));
    await user.click(await screen.findByRole('option', { name: 'Not chosen' }));
    await waitFor(() => expect(lastState()?.data).toEqual({ details: { appearance: 'Tall' } }), slow);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('textbox', { name: 'Character name' })).toHaveValue('Aria');
  });

  it('shows why the server refuses to save', async () => {
    const { user, fail } = setUp('class', empty);
    fail.set('saveCharacterDraft', 'Reed Guard is not open for this character.');

    await user.click(await screen.findByRole('radio', { name: 'Reed Guard' }));

    expect(await screen.findByText('Reed Guard is not open for this character.', undefined, slow)).toBeInTheDocument();
    expect(screen.getByText('Could not save.')).toBeInTheDocument();

    fail.clear();
    await user.click(screen.getByRole('radio', { name: 'Reed Seer' }));
    expect(await screen.findByText('Saved', undefined, slow)).toBeInTheDocument();
    expect(screen.queryByText('Reed Guard is not open for this character.')).not.toBeInTheDocument();
  });

  it('offers to try again when the options cannot be loaded', async () => {
    let isOffline = true;
    const { user } = setUp('class', empty, {
      onQuery: (name) => {
        if (isOffline && name === 'loadRuleEntriesQuery') {
          throw new Error('offline');
        }
        return {};
      },
    });

    expect(await screen.findByText('The options could not be loaded')).toBeInTheDocument();
    isOffline = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('radio', { name: 'Reed Guard' })).toBeInTheDocument();
  });
});
