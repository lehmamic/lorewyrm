import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, CharacterPlay, Entry, HoldingAnswer, HoldingState } from '@lorewyrm/plugin-api';
import { repositoryRoot } from '@lorewyrm/plugin-api/testing/repository';

import { campaignFixture, characterFixture, createFixtureApi } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { findDetails } from '../../test/find-details';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';

const caravan = testBundleWithPackEntries('drift-caravan');
const stations = JSON.parse(
  readFileSync(
    join(repositoryRoot, 'src/packages/plugin-api/fixtures/content-packs/drift-caravan-stations/pack.json'),
    'utf8',
  ),
) as { entries: Entry[] };
const withStations = {
  ...caravan,
  pack: { ...caravan.pack, entries: [...caravan.pack.entries, ...stations.entries] },
};

const drover: CharacterDraft = {
  systemId: 'drift-caravan',
  level: 2,
  values: { stamina: 3 },
  choices: {},
  entries: [{ id: 'drift-caravan:role:drover' }, { id: 'drift-caravan:home:dune' }],
};

const small = { id: 'small', name: { en: 'Small', de: 'Klein' } };
const mill = { entry: 'drift-caravan:station-room:spice-mill', size: small };
const trough = { entry: 'drift-caravan:station-room:water-trough', size: small };

type Options = {
  play?: CharacterPlay;
  otherPlay?: CharacterPlay;
  level?: number;
  isGameMaster?: boolean;
  hasCampaign?: boolean;
  viewerCanEdit?: boolean;
  hasPack?: boolean;
  firstAnswer?: () => Promise<HoldingAnswer>;
  failingId?: string;
  path?: string;
};

const ruleSystem = { __typename: 'RuleSystem', id: 'drift-caravan', name: 'Drift Caravan' };

function setUp({
  play = { values: { coins: 20 } },
  otherPlay,
  level = 2,
  isGameMaster = false,
  hasCampaign = true,
  viewerCanEdit = true,
  hasPack = true,
  firstAnswer,
  failingId = '',
  path = '/characters/character-1',
}: Options = {}) {
  const rulePlugin = rulePluginFixture(hasPack ? withStations : caravan);
  const character = {
    status: 'ACTIVE' as const,
    ruleSystem,
    draft: null,
    rulePlugin,
    viewerCanEdit,
    viewerIsGameMaster: isGameMaster,
    ...(!hasCampaign && { currentCampaign: null }),
  };
  const state = JSON.stringify({ ...drover, level });
  const characters = [
    characterFixture({ ...character, name: 'Sefa Reed', state, play: JSON.stringify(play) }),
    ...(otherPlay
      ? [
          characterFixture({
            ...character,
            id: 'character-2',
            name: 'Ilo Marsh',
            state,
            play: JSON.stringify(otherPlay),
          }),
        ]
      : []),
  ];
  const { onMutation } = createCharacterMutations(characters, drover, rulePlugin);
  const pluginHost = createTestPluginHost();
  let nextAnswer = firstAnswer;
  const app = renderApp({
    pluginHost: {
      ...pluginHost,
      holding: (...request) => {
        const answer = nextAnswer;
        nextAnswer = undefined;
        return answer ? answer() : pluginHost.holding(...request);
      },
    },
    path: `${hasCampaign ? '/campaigns/campaign-1' : ''}${path}`,
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture({ ruleSystem, rulePlugin, characters, viewerCanEdit: isGameMaster })],
      onMutation: (operation, variables) => {
        if ((variables.input as { id?: string } | undefined)?.id === failingId) {
          throw new Error('broken');
        }
        return onMutation!(operation, variables);
      },
    }),
  });
  const stored = (index = 0) => JSON.parse(characters[index]!.play ?? '{}') as CharacterPlay;
  const callElsewhere = (called: number) => {
    characters[0]!.play = JSON.stringify({ ...stored(), holding: { ...stored().holding, called } });
  };
  return {
    ...app,
    user: userEvent.setup(),
    callElsewhere,
    stored,
    holding: (index = 0): HoldingState => stored(index).holding ?? {},
  };
}

type User = ReturnType<typeof userEvent.setup>;

const station = () => screen.findByRole('region', { name: 'Way station' });
const button = (name: string | RegExp) => screen.findByRole('button', { name });

async function pick(user: User, field: string, option: RegExp) {
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: field }));
  await user.click(await screen.findByRole('option', { name: option }));
}

async function undo(user: User, title: string) {
  const toast = (await screen.findAllByText(title, { selector: 'div' })).at(-1)!.closest('li')!;
  await user.click(within(toast).getByRole('button', { name: /Undo/ }));
}

describe('A holding on the character sheet', () => {
  it.each([
    ['without a content pack that has its rules', { hasPack: false }],
    ['while the character may not have one', { level: 1 }],
  ])('is not there %s', async (_, options) => {
    setUp(options);

    expect(await screen.findByRole('region', { name: 'Condition' })).toBeInTheDocument();
    await expect(screen.findByRole('region', { name: 'Way station' }, { timeout: 500 })).rejects.toThrow();
  });

  it('gets a facility for money, which an undo gives back', async () => {
    const { user, holding, stored } = setUp();
    expect(within(await station()).getByText('Rooms: 0 of 2')).toBeInTheDocument();

    await user.click(await button('Add a facility'));
    await pick(user, 'Facility', /^Spice mill/);
    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByText('You can add this.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));

    expect(await within(await station()).findByText('Under construction')).toBeInTheDocument();
    await waitFor(() => expect(holding().facilities).toMatchObject({ 'station-room-spice-mill-1': mill }));
    expect(stored().values).toEqual({ coins: 15 });

    await undo(user, 'Spice mill added');
    await waitFor(() => expect(stored().values).toEqual({ coins: 20 }));
    expect(holding().facilities).toEqual({});
  });

  it('says why a facility is locked and what is missing', async () => {
    const { user } = setUp({ play: { values: { coins: 1 } } });

    await user.click(await button('Add a facility'));
    await pick(user, 'Facility', /^Bell foundry.*Locked:/);
    const dialog = screen.getByRole('dialog');

    expect(await within(dialog).findByText('Something is missing.')).toBeInTheDocument();
    const add = within(dialog).getByRole('button', { name: 'Add' });
    expect(add).toBeDisabled();
    expect(add).toHaveAccessibleDescription(/level 4.*missing/);
    await expectNoAxeViolations(document.body);
  });

  it('counts the limit of the rules, but not the facility that is replaced', async () => {
    const play = {
      values: { coins: 50 },
      holding: { facilities: { a: mill, b: { ...mill, entry: 'drift-caravan:station-room:bell-foundry' } } },
    };
    const { user, holding } = setUp({ play });

    await user.click(await button('Add a facility'));
    await pick(user, 'Facility', /^Spice mill.*Locked: /);
    await user.click(await button('Cancel'));

    await user.click(await button('Replace Bell foundry'));
    await pick(user, 'Facility', /^Water trough/);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Replace' }));
    await waitFor(() => expect(Object.keys(holding().facilities ?? {})).toEqual(['a', 'station-room-water-trough-1']));
  });

  it('takes a called turn with an order and keeps what it cost and gave', async () => {
    const play = { values: { coins: 20 }, holding: { called: 1, facilities: { mill, trough } } };
    const { user, holding, stored } = setUp({ play });

    expect(await screen.findByText('Turn 1 is due')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Call a turn' })).not.toBeInTheDocument();
    await user.click(await button('Take the turn'));
    await pick(user, 'Spice mill, Small', /^Grind/);
    const dialog = screen.getByRole('dialog');
    await expectNoAxeViolations(document.body);
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Take the turn' })).toBeEnabled());
    await user.click(within(dialog).getByRole('button', { name: 'Take the turn' }));

    expect(await screen.findByText('The game master calls the next turn.')).toBeInTheDocument();
    const turns = screen.getByRole('list', { name: 'Taken turns' });
    expect(within(turns).getByText('Turn 1')).toBeInTheDocument();
    expect(turns).toHaveTextContent(/Spice mill: Grind.* · Paid 1 MK → \d × Spice pouch/);
    await waitFor(() => expect(holding().turns?.[1]?.orders).toHaveLength(1));
    expect(stored().values).toEqual({ coins: 19 });
    expect(JSON.stringify(stored().inventory)).toContain('drift-caravan:');

    await undo(user, 'Turn 1 taken');
    await waitFor(() => expect(stored().values).toEqual({ coins: 20 }));
    expect(holding().turns).toEqual({});
  });

  it('shows an order that is locked with its reason', async () => {
    const { user } = setUp({ play: { holding: { called: 1, facilities: { mill } } } });

    await user.click(await button('Take the turn'));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Spice mill, Small' }));

    const option = await screen.findByRole('option', { name: /Locked: Only in the size Large/ });
    expect(option).toHaveAttribute('aria-disabled', 'true');
  });

  it('gets an event from the random table for its latest turn', async () => {
    const { user, holding } = setUp({
      play: { holding: { called: 1, facilities: { trough }, turns: { 1: { days: 7 } } } },
    });

    await user.click(await button('Roll an event'));

    expect(await button('Roll the event again')).toBeInTheDocument();
    await waitFor(() => expect(holding().turns?.[1]?.event?.table).toBe('drift-caravan:chance-table:roadside-event'));
    expect(holding().turns?.[1]?.event?.results.length).toBeGreaterThan(0);
  });

  it('is only shown to who may not change the character', async () => {
    setUp({ viewerCanEdit: false, play: { holding: { called: 1, facilities: { mill } } } });

    expect(await within(await station()).findByText('Turn 1 is due')).toBeInTheDocument();
    expect(within(await station()).getByRole('list', { name: 'Facilities' })).toHaveTextContent('Spice mill');
    expect(screen.queryByRole('button', { name: /turn|facility|Remove|Replace/i })).not.toBeInTheDocument();
  });

  it('is called by the player themselves without a campaign', async () => {
    const { user, holding } = setUp({ hasCampaign: false, play: { holding: { facilities: { mill } } } });

    await user.click(await button('Call a turn'));

    expect(await screen.findByText('Turn 1 is due')).toBeInTheDocument();
    await waitFor(() => expect(holding().called).toBe(1));
  });

  it('counts a call that the page has not seen yet', async () => {
    const { user, holding, callElsewhere } = setUp({ isGameMaster: true, play: { holding: { called: 1 } } });
    const call = await button('Call a turn');
    callElsewhere(3);

    await user.click(call);

    await waitFor(() => expect(holding().called).toBe(4));
  });

  it.each([
    ['fails', () => Promise.reject(new Error('broken'))],
    ['answers nonsense', () => Promise.resolve({ holding: { turnDays: 7 } } as unknown as HoldingAnswer)],
  ])('says when the rule system %s, and asks again', async (_, firstAnswer) => {
    const { user } = setUp({ firstAnswer });

    const failure = await screen.findByText('The rule system could not answer');
    await user.click(within(failure.closest('[role="alert"]')!).getByRole('button', { name: 'Try again' }));

    expect(await button('Add a facility')).toBeInTheDocument();
  });

  it('is connected once both characters want it', async () => {
    const { user, holding } = setUp({
      play: { holding: { facilities: { mill } } },
      otherPlay: { holding: { facilities: { trough }, partners: { 'character-1': true } } },
    });
    const region = await screen.findByRole('region', { name: 'Connected: Way stations' });
    expect(within(region).getByText('wants to connect')).toBeInTheDocument();
    expect(region).not.toHaveTextContent('Water trough');

    await user.click(within(region).getByRole('button', { name: 'Connect with Ilo Marsh' }));

    expect(await within(region).findByRole('list', { name: 'Facilities of Ilo Marsh' })).toHaveTextContent(
      'Water trough',
    );
    await waitFor(() => expect(holding().partners).toEqual({ 'character-2': true }));
  });

  it('opens the connected character beside the page when its own sheet is there', async () => {
    const { user, router } = setUp({
      path: '?tool=details&entry=character%3Acharacter-1',
      play: { holding: { facilities: { mill }, partners: { 'character-2': true } } },
      otherPlay: { holding: { facilities: { trough }, partners: { 'character-1': true } } },
    });
    const panel = await findDetails('Sefa Reed');

    await user.click(await within(panel).findByRole('link', { name: 'Ilo Marsh' }));

    await findDetails('Ilo Marsh');
    expect(router.state.location.pathname).toBe('/campaigns/campaign-1');
  });
});

describe('The holdings of a campaign', () => {
  const path = '/characters?view=holdings';
  const play = {
    holding: { called: 1, facilities: { mill }, turns: { 1: { days: 7 } }, partners: { 'character-2': true } },
  };
  const otherPlay = { holding: { facilities: { trough }, partners: { 'character-1': true as const } } };

  it('are all shown to the game master, who calls a turn for them', async () => {
    const { user, holding } = setUp({ path, isGameMaster: true, play: play as CharacterPlay, otherPlay });

    const list = await screen.findByRole('list', { name: 'Way stations' });
    expect(within(list).getByText('Connected with Ilo Marsh')).toBeInTheDocument();
    expect(await within(list).findByText(/Spice mill/)).toBeInTheDocument();
    await expectNoAxeViolations(document.body);
    await user.click(await button('Call a turn for all'));

    expect(await within(list).findByText('Turn 2 is due')).toBeInTheDocument();
    await waitFor(() => expect([holding().called, holding(1).called]).toEqual([2, 1]));

    await undo(user, 'Turn called');
    await waitFor(() => expect([holding().called, holding(1).called]).toEqual([1, 0]));
  });

  it('get their turn also when another one cannot be changed', async () => {
    setUp({ path, isGameMaster: true, play: play as CharacterPlay, otherPlay, failingId: 'character-1' });
    const user = userEvent.setup();

    await user.click(await button('Call a turn for all'));

    expect(await screen.findByText('Sefa Reed was not changed')).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Way stations' });
    expect(await within(list).findAllByText('No turn is due')).toHaveLength(1);
    expect(within(list).getByText('Turn 1 is due')).toBeInTheDocument();
  });

  it('are not offered to players, nor without any holding', async () => {
    const { unmount } = setUp({ path, play: play as CharacterPlay });
    expect(await screen.findByRole('list', { name: 'Characters' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'View' })).not.toBeInTheDocument();
    unmount();

    setUp({ path, isGameMaster: true });
    expect(await screen.findByRole('list', { name: 'Characters' })).toBeInTheDocument();
    expect(screen.queryByText('Way stations')).not.toBeInTheDocument();
  });
});
