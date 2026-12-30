import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft } from '@lorewyrm/plugin-api';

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
import { clickOutsideAct } from '../../test/click-outside-act';
import { findDetails } from '../../test/find-details';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';
import { createUnsavedInputProbe } from '../../test/unsaved-input-probe';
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
  image?: string;
  onQuery?: (name: string, variables: Record<string, unknown>) => Record<string, unknown>;
};

function setUp(
  stepId: string,
  state: CharacterDraft,
  { path = inCampaign, character = {}, image, onQuery }: Options = {},
) {
  const rulePlugin = rulePluginFixture(testBundleWithPackEntries('dnd-2024'));
  const characters = [
    characterFixture({
      rulePlugin,
      draft: workflowDraftFixture({ workflowId: 'create', stepId, state: JSON.stringify(state) }),
      ...character,
    }),
  ];
  const { onMutation, calls, fail } = createCharacterMutations(characters, empty, rulePlugin);
  const asked: { name: string; campaignId: unknown; onlyAssigned: unknown }[] = [];
  const compendium = characterOptions().map((entry) =>
    image && entry.id === reedGuardId
      ? { ...entry, imageId: image, imageCampaignId: 'campaign-1', imageAlt: 'A guard in the reeds' }
      : entry,
  );
  const { probe, hasUnsavedInput } = createUnsavedInputProbe();
  const app = renderApp({
    shellExtension: probe,
    path,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture({ rulePlugin, characters })],
      characters,
      compendium,
      onMutation,
      onQuery: (name, variables) => {
        if (name.startsWith('loadRuleEntries')) {
          asked.push({ name, campaignId: variables.campaignId, onlyAssigned: variables.onlyAssigned });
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

  return { ...app, user: userEvent.setup(), asked, fail, lastState, hasUnsavedInput };
}

const preview = () => screen.getByRole('complementary', { name: 'What you already have' });

describe('Creating a character with compendium entries', () => {
  it('offers the open options with their text and calculates with them', async () => {
    const { container, user, asked } = setUp('class', empty);

    expect(await screen.findByRole('radio', { name: 'Reed Guard' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Fighter' })).toBeInTheDocument();
    expect(preview()).toHaveTextContent('What your character has appears here as you choose.');

    await user.click(screen.getByRole('radio', { name: 'Reed Guard' }));

    const chosen = screen.getByRole('region', { name: 'Reed Guard' });
    expect(within(chosen).getByText('story')).toBeInTheDocument();
    await waitFor(() => expect(preview()).toHaveTextContent(/Hit points\D*11/i));
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: 'Change Reed Guard' }));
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

  it.each([true, false])(
    'limits the options to assigned books unless the viewer owns it: %s',
    async (viewerIsOwner) => {
      const { asked } = setUp('class', empty, { character: { viewerIsOwner } });

      expect(await screen.findByRole('radio', { name: 'Reed Guard' })).toBeInTheDocument();
      expect(asked.length).toBeGreaterThan(0);
      expect(asked.every(({ onlyAssigned }) => onlyAssigned === !viewerIsOwner)).toBe(true);
    },
  );

  it('opens the details of an option without choosing it', async () => {
    const { user } = setUp('class', empty, { path: anywhere, character: { currentCampaign: null } });

    await user.click(await screen.findByRole('button', { name: 'More about it: Reed Seer' }));
    clickOutsideAct(screen.getByRole('button', { name: 'Details of Reed Seer' }));

    const details = await findDetails('Reed Seer');
    expect(await within(details).findByText('story')).toBeInTheDocument();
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

    await user.click(screen.getByRole('button', { name: 'Change Tide Watcher' }));
    await user.click(await screen.findByRole('radio', { name: 'Lamp Keeper' }));
    expect(screen.queryByText(/no longer open/)).not.toBeInTheDocument();
  });

  it('shows the choices of a background and its feat and drops them with another background', async () => {
    const { user, lastState } = setUp('background', guard);

    await user.click(await screen.findByRole('radio', { name: 'Lamp Keeper' }));
    expect(await screen.findByText('Step “Ability Scores”: Ability bonus')).toBeInTheDocument();
    const charm = await screen.findByRole('group', { name: 'Lucky charm' });
    await user.click(within(charm).getByRole('radio', { name: 'Coin' }));
    await waitFor(
      () => expect(lastState()?.choices).toEqual({ 'dnd-2024:feat:steady-hands#charm': { options: ['coin'] } }),
      slow,
    );
    expect(lastState()?.entries).toContainEqual({ id: lampKeeperId });

    await user.click(screen.getByRole('button', { name: 'Change Lamp Keeper' }));
    await user.click(screen.getByRole('radio', { name: 'Soldier' }));
    await waitFor(() => expect(lastState()?.choices).toEqual({}), slow);
  });

  it('shows what is in a package and wears its armor', async () => {
    const { container, user } = setUp('equipment', guard);

    const packageA = await screen.findByRole('radio', { name: /Package A/ });
    await waitFor(() => expect(packageA.parentElement).toHaveTextContent('Chain Mail, Reed Spear ×3, 4 GP'));
    expect(screen.getByRole('radio', { name: /Package B/ })).toHaveAccessibleDescription('90 GP');
    await expectNoAxeViolations(container);

    await user.click(packageA);
    await waitFor(() => expect(preview()).toHaveTextContent(/Armor Class\D*16/));

    const shop = await screen.findByRole('region', { name: 'Shopping' });
    expect(shop).toHaveTextContent('4 GP of 4 GP left');
    await user.click(within(shop).getByRole('button', { name: 'Shopping' }));
    expect(await within(shop).findByRole('row', { name: /Dagger.*2 GP/ })).toBeInTheDocument();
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

    await user.click(await screen.findByRole('button', { name: 'Change name and picture' }));
    await user.type(await screen.findByRole('textbox', { name: 'What is your character called?' }), 'Aria');
    await user.click(within(screen.getByRole('list', { name: 'Steps' })).getByRole('button', { name: /Details/ }));
    await user.type(await screen.findByRole('textbox', { name: 'Appearance' }), 'Tall');
    await user.click(screen.getByRole('radio', { name: 'Neutral Good' }));
    await waitFor(
      () =>
        expect(lastState()).toMatchObject({
          choices: { 'create#alignment': { options: ['neutral-good'] } },
          data: { details: { appearance: 'Tall' } },
        }),
      slow,
    );
    await expectNoAxeViolations(container);

    await user.clear(screen.getByRole('textbox', { name: 'Appearance' }));
    await waitFor(() => expect(lastState()?.data).toEqual({ details: {} }), slow);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Review' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Aria' })).toBeInTheDocument();
  });

  it('shows why the server refuses to save', async () => {
    const { user, fail, hasUnsavedInput } = setUp('class', empty);
    fail.set('saveCharacterDraft', 'Reed Guard is not open for this character.');

    await user.click(await screen.findByRole('radio', { name: 'Reed Guard' }));

    expect(await screen.findByText('Reed Guard is not open for this character.', undefined, slow)).toBeInTheDocument();
    expect(screen.getByText('Could not save.')).toBeInTheDocument();
    expect(hasUnsavedInput()).toBe(true);

    fail.clear();
    await user.click(screen.getByRole('button', { name: 'Change Reed Guard' }));
    await user.click(screen.getByRole('radio', { name: 'Reed Seer' }));
    expect(await screen.findByText('Saved', undefined, slow)).toBeInTheDocument();
    await waitFor(() => expect(hasUnsavedInput()).toBe(false));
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

  it('describes a class without a book: facts, features of the first level and no empty image', async () => {
    const { container, user } = setUp('class', empty);

    const cleric = await screen.findByRole('radio', { name: 'Cleric' });
    await waitFor(() =>
      expect(cleric).toHaveAccessibleDescription(/^D8 · Wisdom · Spells Class with spell slots built on Wisdom/),
    );
    expect(cleric.querySelector('img')).toBeNull();
    await user.click(cleric);

    const chosen = within(screen.getByRole('region', { name: 'Cleric' }));
    expect((await chosen.findByText(/^saving throws$/i)).nextElementSibling).toHaveTextContent('Wisdom, Charisma');
    const rows = within(screen.getByRole('group', { name: 'Features and choices' }));
    await user.click(await rows.findByRole('button', { name: 'Spellcasting' }));
    expect(await rows.findByText(/You have learned to cast spells/)).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('shows the image of an option from a book', async () => {
    const { user } = setUp('class', empty, { image: 'image-1' });

    const guard = await screen.findByRole('radio', { name: 'Reed Guard' });
    const url = '/images/image-1?campaignId=campaign-1';
    expect(guard.parentElement!.querySelector('img')).toHaveAttribute('src', url);
    await user.click(guard);
    expect(
      within(screen.getByRole('region', { name: 'Reed Guard' })).getByRole('img', { name: 'A guard in the reeds' }),
    ).toHaveAttribute('src', url);
  });

  it('opens the details of an option that exists only in the rule system', async () => {
    setUp('spells', { ...empty, entries: [{ id: 'dnd-2024:class:cleric' }] });

    fireEvent.click(await screen.findByRole('button', { name: 'More about it: Guidance' }));
    clickOutsideAct(screen.getByRole('button', { name: 'Details of Guidance' }));

    const details = await findDetails('Guidance');
    expect(await within(details).findByText(/You touch a willing creature/)).toBeInTheDocument();
    expect(screen.queryByText('Entry not found')).not.toBeInTheDocument();
  });

  it('shows six scores with the bonus of the background, the total and the modifier', async () => {
    const { container, user } = setUp('abilities', {
      ...empty,
      entries: [{ id: 'dnd-2024:class:cleric' }, { id: 'dnd-2024:background:acolyte' }],
      choices: {
        'create#ability-method': { options: ['standard-array'] },
        'dnd-2024:background:acolyte#ability-scores': { assign: { wis: 2, cha: 1 } },
      },
    });

    const scores = within(await screen.findByRole('group', { name: 'Standard array' }));
    expect(scores.getAllByRole('combobox')).toHaveLength(6);
    expect(scores.getByText('+2 Acolyte')).toBeInTheDocument();
    expect(scores.getAllByText('Score –')).toHaveLength(6);

    await user.click(scores.getByRole('combobox', { name: 'Wisdom' }));
    await user.click(await screen.findByRole('option', { name: '15' }));
    expect(await scores.findByText('Score 17 = 15 + 2 Acolyte')).toBeInTheDocument();
    expect(scores.getByText('+3')).toHaveTextContent('Modifier +3');
    await expectNoAxeViolations(container);
  });

  it('shows the skills with ability and bonus, and those of the background as fixed', async () => {
    const { container, user } = setUp('class', {
      ...empty,
      values: { ...empty.values, wis: 16 },
      entries: [{ id: 'dnd-2024:class:cleric' }, { id: 'dnd-2024:background:acolyte' }],
    });

    const fixed = within((await screen.findAllByRole('list', { name: 'Already yours' }))[0]!);
    expect(fixed.getByText('Insight')).toBeInTheDocument();
    expect(fixed.queryByRole('checkbox')).not.toBeInTheDocument();
    const origins = fixed
      .getAllByRole('listitem')
      .filter(({ textContent }) => textContent.includes('Origin: Background Acolyte'));
    expect(origins).toHaveLength(2);

    const medicine = await screen.findByRole('checkbox', { name: /Medicine/ });
    const row = within(medicine.closest('div')!.parentElement!);
    expect(await row.findByText('+3')).toBeInTheDocument();
    await user.click(medicine);
    expect(await row.findByText('+5')).toBeInTheDocument();
    expect(row.getByText('proficient')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });
});
