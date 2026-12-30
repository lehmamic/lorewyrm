import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, CharacterPlay, CraftingWork } from '@lorewyrm/plugin-api';

import type { PluginHost } from '../../rule-engine/plugin-host';
import { campaignFixture, characterFixture, createFixtureApi } from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';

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

const rope = (done = 0): CraftingWork => ({
  entry: 'cinder-watch:supply:tar-rope',
  cost: { amount: 3, currency: 'crowns' },
  days: 5,
  done,
  helpers: 0,
  pace: [2, 3],
});

const lockedOptions = [
  {
    __typename: 'LockedOption',
    entryId: 'cinder-watch:calling:warden',
    name: 'Warden',
    books: ['Sample Handbook'],
    isChosen: true,
    isItem: false,
  },
];

type Options = {
  play?: CharacterPlay;
  isGameMaster?: boolean;
  hasCampaign?: boolean;
  viewerCanEdit?: boolean;
  isLocked?: boolean;
  hasCrafting?: boolean;
  craft?: PluginHost['crafting'];
  undoSaved?: Promise<never>;
};

function setUp({
  play,
  isGameMaster = false,
  hasCampaign = true,
  viewerCanEdit = true,
  isLocked = false,
  hasCrafting = true,
  craft,
  undoSaved,
}: Options = {}) {
  const { crafting: _crafting, ...plain } = watch.pack;
  const rulePlugin = rulePluginFixture({ ...watch, pack: hasCrafting ? watch.pack : plain });
  const characters = [
    characterFixture({
      name: 'Hob Ashby',
      status: 'ACTIVE',
      ruleSystem: { __typename: 'RuleSystem', id: 'cinder-watch', name: 'Cinder Watch' },
      state: JSON.stringify(warden),
      draft: null,
      play: play ? JSON.stringify(play) : null,
      rulePlugin,
      viewerCanEdit,
      viewerIsGameMaster: isGameMaster,
      ...(!hasCampaign && { currentCampaign: null }),
      ...(isLocked && { lockedOptions }),
    }),
  ];
  const { onMutation } = createCharacterMutations(characters, warden, rulePlugin);
  const pluginHost = createTestPluginHost();
  const app = renderApp({
    pluginHost: craft ? { ...pluginHost, crafting: craft } : pluginHost,
    path: `${hasCampaign ? '/campaigns/campaign-1' : ''}/characters/character-1?tab=kit`,
    fetchGraphQL: createFixtureApi({
      campaigns: [
        campaignFixture({
          ruleSystem: { __typename: 'RuleSystem', id: 'cinder-watch', name: 'Cinder Watch' },
          rulePlugin,
          characters,
        }),
      ],
      onMutation: (name, variables) => {
        const { patch } = variables.input as { patch?: string };
        return undoSaved && patch?.includes('"entry"') ? undoSaved : onMutation(name, variables);
      },
    }),
  });
  const stored = () => JSON.parse(characters[0]!.play ?? '{}') as CharacterPlay;
  const works = () => Object.values(stored().crafting ?? {});
  const piecesOf = (entry: string) =>
    Object.values(stored().inventory ?? {}).reduce(
      (total, item) => total + ('entry' in item && item.entry === `cinder-watch:${entry}` ? item.quantity : 0),
      0,
    );
  return { ...app, user: userEvent.setup(), stored, works, piecesOf };
}

type User = ReturnType<typeof userEvent.setup>;

const group = () => screen.findByRole('region', { name: 'Crafting' });
const button = (name: string | RegExp) => screen.getByRole('button', { name });

async function choose(user: User, item: string) {
  await user.click(await screen.findByRole('button', { name: 'Craft an item' }));
  const dialog = await screen.findByRole('dialog', { name: 'Craft an item' });
  await user.click(within(dialog).getByRole('button', { name: 'Item' }));
  await user.click(await screen.findByRole('option', { name: new RegExp(`^${item}`) }));
  return dialog;
}

const requirements = (dialog: HTMLElement) =>
  within(within(dialog).getByRole('list', { name: 'Requirements' }))
    .getAllByRole('listitem')
    .map(({ textContent }) => textContent);

const startButton = (dialog: HTMLElement) => within(dialog).getByRole('button', { name: 'Start crafting' });

async function undo(user: User, title: string) {
  const toast = (await screen.findAllByText(title, { selector: 'div' })).at(-1)!.closest('li')!;
  await user.click(within(toast).getByRole('button', { name: /Undo/ }));
}

describe('Crafting on the character sheet', () => {
  it('says what is missing for a recipe and starts nothing', async () => {
    const { user } = setUp();
    expect(within(await group()).getByText('You are not crafting anything.')).toBeInTheDocument();

    const dialog = await choose(user, 'Brass cap');

    expect(await within(dialog).findByText('Something is missing.')).toBeInTheDocument();
    expect(requirements(dialog)).toEqual(['Met: Drilled: Fire hook', 'Missing: At least level 2']);
    expect(startButton(dialog)).toBeDisabled();
    expect(startButton(dialog)).toHaveAccessibleDescription('Missing: At least level 2');
    await expectNoAxeViolations(dialog);
  });

  it('says how much money is missing', async () => {
    const { user } = setUp();

    const dialog = await choose(user, 'Soot coat');

    expect(await within(dialog).findByText('4 cr are missing')).toBeInTheDocument();
    expect(requirements(dialog)).toEqual(['Met: Drilled: Ember sling', 'Missing: 4 cr are missing']);
    expect(startButton(dialog)).toBeDisabled();
  });

  it('says that an item without a recipe cannot be crafted', async () => {
    const { user } = setUp();

    const dialog = await choose(user, 'Oilskin coat');

    expect(await within(dialog).findByText('This item cannot be crafted.')).toBeInTheDocument();
    expect(startButton(dialog)).toBeDisabled();
  });

  it('shows cost and time, pays with change and gives the money back on undo', async () => {
    const { user, stored, works } = setUp({ play: { values: { crowns: 0, bits: 40 } } });

    const dialog = await choose(user, 'Tar rope');
    expect(await within(dialog).findByText('You can craft this.')).toBeInTheDocument();
    expect(within(dialog).getByText('3 cr')).toBeInTheDocument();
    expect(within(dialog).getByText('0 cr, 40 bits')).toBeInTheDocument();
    expect(within(dialog).getByText('5 days')).toBeInTheDocument();
    expect(within(dialog).queryByRole('spinbutton', { name: 'Days' })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'One helper more' }));
    expect(within(dialog).getByText('3 days with 1 helper')).toBeInTheDocument();
    await user.click(startButton(dialog));

    await waitFor(() => expect(works()).toEqual([{ ...rope(), helpers: 1 }]));
    expect(stored().values).toEqual({ crowns: 0, bits: 10 });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(button('Craft an item')).toHaveFocus());
    const row = within(await group()).getByRole('listitem');
    expect(within(row).getByText('0 of 5 days')).toBeInTheDocument();
    expect(within(row).getByText('3 days left with 1 helper')).toBeInTheDocument();
    expect(within(row).getByText('Paid 3 cr')).toBeInTheDocument();

    await undo(user, 'Started crafting Tar rope');

    await waitFor(() => expect(works()).toEqual([]));
    expect(stored().values).toEqual({ crowns: 0, bits: 40 });
  });

  it('keeps several works, each with days and helpers of its own', async () => {
    const { user, stored } = setUp({ play: { crafting: { 'supply-tar-rope-1': rope(1) } } });

    const dialog = await choose(user, 'Tar rope');
    await within(dialog).findByText('You can craft this.');
    await user.click(startButton(dialog));
    await waitFor(() => expect(Object.keys(stored().crafting!)).toHaveLength(2));

    await user.click(button('Add a day to Tar rope, 1 of 2'));
    await waitFor(() => expect(stored().crafting!['supply-tar-rope-1']!.done).toBe(2));
    await user.click(button('One helper more for Tar rope, 2 of 2'));
    await waitFor(() => expect(stored().crafting!['supply-tar-rope-2']!.helpers).toBe(1));
    await user.click(button('Add a day to Tar rope, 2 of 2'));
    await waitFor(() => expect(stored().crafting!['supply-tar-rope-2']!.done).toBe(2));
    expect(screen.getByRole('progressbar', { name: 'Progress of Tar rope, 2 of 2' })).toHaveAttribute(
      'aria-valuetext',
      '2 of 5 days',
    );

    await undo(user, 'Day added to Tar rope');
    await waitFor(() => expect(stored().crafting!['supply-tar-rope-2']!.done).toBe(0));
  });

  it('puts the pieces into the inventory with the last day and takes them back on undo', async () => {
    const { user, works, piecesOf } = setUp();
    const dialog = await choose(user, 'Iron wedge');
    expect(await within(dialog).findByText('4 pieces')).toBeInTheDocument();
    expect(within(dialog).getByText('One bar of scrap iron gives four wedges.')).toBeInTheDocument();
    await user.click(startButton(dialog));
    await waitFor(() => expect(works()).toHaveLength(1));
    const before = 6;

    await user.click(await screen.findByRole('button', { name: 'Add a day to Iron wedge' }));

    await waitFor(() => expect(works()).toEqual([]));
    expect(piecesOf('gear:iron-wedge')).toBe(before + 4);
    expect(await screen.findByText('Iron wedge is finished and in the inventory', { selector: 'div' })).toBeVisible();
    await waitFor(() => expect(button('Craft an item')).toHaveFocus());

    await undo(user, 'Iron wedge is finished and in the inventory');

    await waitFor(() => expect(works()).toHaveLength(1));
    expect(works()[0]).toMatchObject({ entry: 'cinder-watch:gear:iron-wedge', done: 0 });
    expect(piecesOf('gear:iron-wedge')).toBe(before);
  });

  it.each([
    { done: 0, outcome: 'The cost was returned.', money: 15 },
    { done: 2, outcome: 'The material is used up.', money: 12 },
  ])('cancels work with $done days done', async ({ done, outcome, money }) => {
    const { user, stored, works } = setUp({ play: { crafting: { 'supply-tar-rope-1': rope(done) } } });
    await group();

    await user.click(await screen.findByRole('button', { name: 'Cancel crafting Tar rope' }));

    await waitFor(() => expect(works()).toEqual([]));
    expect(screen.getByText(outcome, { selector: 'div' })).toBeInTheDocument();
    expect(stored().values?.crowns ?? 12).toBe(money);
    await waitFor(() => expect(button('Craft an item')).toHaveFocus());

    await undo(user, 'Cancelled crafting Tar rope');

    await waitFor(() => expect(works()).toEqual([rope(done)]));
    expect(stored().values?.crowns ?? 12).toBe(12);
  });

  it('moves the focus to the next work after a cancel and finds works by name', async () => {
    const wedge: CraftingWork = {
      entry: 'cinder-watch:gear:iron-wedge',
      quantity: 4,
      cost: { amount: 12, currency: 'bits' },
      days: 2,
      done: 0,
    };
    const { user } = setUp({ play: { crafting: { first: rope(), second: wedge } } });
    await group();

    await user.type(screen.getByRole('searchbox', { name: 'Search items' }), 'wedge');
    const rows = async () => within(await group()).queryAllByRole('listitem');
    await waitFor(async () => expect(await rows()).toHaveLength(1));
    await user.clear(screen.getByRole('searchbox', { name: 'Search items' }));
    await waitFor(async () => expect(await rows()).toHaveLength(2));

    await user.click(button('Cancel crafting Tar rope'));

    await waitFor(() => expect(button('Add a day to Iron wedge')).toHaveFocus());
  });

  const openTerms = async (user: User) => {
    await group();
    await user.click(await screen.findByRole('button', { name: 'Change cost and time of Tar rope' }));
    return screen.findByRole('dialog', { name: 'Change cost and time' });
  };

  const costIn = (dialog: HTMLElement) => within(dialog).getByRole('spinbutton', { name: 'Material cost (cr)' });

  it('says at the field when the game master asks for more than the purse holds', async () => {
    const { user } = setUp({ isGameMaster: true, play: { crafting: { 'supply-tar-rope-1': rope(2) } } });
    const dialog = await openTerms(user);
    const save = within(dialog).getByRole('button', { name: 'Save' });
    expect(save).toBeDisabled();

    await user.clear(costIn(dialog));
    await user.type(costIn(dialog), '30{Tab}');

    expect(await within(dialog).findByText('11 cr are missing', { exact: false })).toBeInTheDocument();
    expect(within(dialog).queryByText('You pay 27 cr.')).not.toBeInTheDocument();
    expect(save).toBeDisabled();
    await expectNoAxeViolations(dialog);
  });

  it('lets the game master change cost and time', async () => {
    const { user, stored } = setUp({ isGameMaster: true, play: { crafting: { 'supply-tar-rope-1': rope(2) } } });
    const dialog = await openTerms(user);

    await user.clear(costIn(dialog));
    await user.type(costIn(dialog), '5{Tab}');
    expect(within(dialog).getByText('You pay 2 cr.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(stored().crafting!['supply-tar-rope-1']!.cost.amount).toBe(5));
    expect(stored().values).toEqual({ crowns: 10 });
    await waitFor(() => expect(button('Change cost and time of Tar rope')).toHaveFocus());

    await undo(user, 'Changed cost and time of Tar rope');
    await waitFor(() => expect(stored().crafting!['supply-tar-rope-1']!.cost.amount).toBe(3));
    expect(stored().values).toEqual({ crowns: 12 });
  });

  it('finishes work whose days the game master cuts to what is done', async () => {
    const { user, works, piecesOf } = setUp({
      isGameMaster: true,
      play: { crafting: { 'supply-tar-rope-1': rope(2) } },
    });
    await group();

    await user.click(await screen.findByRole('button', { name: 'Change cost and time of Tar rope' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change cost and time' });
    const days = within(dialog).getByRole('spinbutton', { name: 'Days' });
    await user.clear(days);
    await user.type(days, '2{Tab}');
    expect(within(dialog).getByText('This finishes the work.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(works()).toEqual([]));
    expect(piecesOf('supply:tar-rope')).toBe(4);
  });

  it('starts with the cost and time that the game master sets', async () => {
    const { user, stored, works } = setUp({ isGameMaster: true });

    const dialog = await choose(user, 'Soot coat');
    const cost = await within(dialog).findByRole('spinbutton', { name: 'Material cost (cr)' });
    expect(cost).toHaveValue('20');
    await user.clear(cost);
    await user.type(cost, '1{Tab}');
    const days = within(dialog).getByRole('spinbutton', { name: 'Days' });
    await user.clear(days);
    await user.type(days, '2{Tab}');
    await user.click(startButton(dialog));

    await waitFor(() => expect(works()).toMatchObject([{ cost: { amount: 1, currency: 'crowns' }, days: 2 }]));
    expect(stored().values).toEqual({ crowns: 11 });
  });

  it('keeps cost and time of a player in a campaign as the rules say', async () => {
    setUp({ play: { crafting: { 'supply-tar-rope-1': rope() } } });
    await group();

    await screen.findByRole('button', { name: 'Cancel crafting Tar rope' });
    expect(screen.queryByRole('button', { name: /^Change cost and time/ })).not.toBeInTheDocument();
  });

  it('lets the owner of a character without a campaign change cost and time', async () => {
    setUp({ hasCampaign: false, play: { crafting: { 'supply-tar-rope-1': rope() } } });

    expect(await screen.findByRole('button', { name: 'Change cost and time of Tar rope' })).toBeInTheDocument();
  });

  it('shows nothing of crafting in a rule system without it', async () => {
    setUp({ hasCrafting: false });

    await screen.findByRole('table', { name: 'Equipment' });
    expect(screen.queryByRole('heading', { name: 'Crafting' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Craft an item' })).not.toBeInTheDocument();
  });

  it('keeps the sheet when an undo fails that a queued day waits for', async () => {
    let fail = (_reason: Error) => {};
    const undoSaved = new Promise<never>((_resolve, reject) => (fail = reject));
    const { user, works } = setUp({ undoSaved, play: { crafting: { 'supply-tar-rope-1': rope() } } });
    await group();

    await user.click(button('Cancel crafting Tar rope'));
    await waitFor(() => expect(works()).toEqual([]));
    await undo(user, 'Cancelled crafting Tar rope');
    await user.click(await screen.findByRole('button', { name: 'Add a day to Tar rope' }));
    fail(new Error('offline'));

    await waitFor(() => expect(screen.queryByRole('progressbar', { name: /Tar rope/ })).not.toBeInTheDocument());
    expect(screen.getByRole('table', { name: 'Equipment' })).toBeInTheDocument();
    expect(button('Craft an item')).toBeEnabled();
  });

  it('refuses a broken answer of the plugin and asks again', async () => {
    const id = 'cinder-watch:supply:tar-rope';
    const cost = { amount: 2.5, currency: 'crowns' };
    const { user } = setUp({
      craft: () => Promise.resolve({ [id]: { cost: { ...cost }, days: 5 } }),
    });

    const dialog = await choose(user, 'Tar rope');
    expect(await within(dialog).findByText('The rule system could not answer')).toBeInTheDocument();
    expect(startButton(dialog)).toBeDisabled();

    cost.amount = 3;
    await user.click(within(dialog).getByRole('button', { name: 'Try again' }));
    expect(await within(dialog).findByText('You can craft this.')).toBeInTheDocument();
  });

  it('locks every action but the cancel while the sheet is locked', async () => {
    const { user, works } = setUp({
      isLocked: true,
      isGameMaster: true,
      play: { crafting: { 'supply-tar-rope-1': rope() } },
    });
    await group();
    const lock = /locked until the missing option is available again/;

    for (const name of ['Craft an item', 'Add a day to Tar rope', 'Change cost and time of Tar rope']) {
      const action = await screen.findByRole('button', { name });
      expect(action).toBeDisabled();
      expect(action).toHaveAccessibleDescription(lock);
    }
    expect(screen.getByRole('spinbutton', { name: 'Helpers for Tar rope' })).toBeDisabled();

    await user.click(button('Cancel crafting Tar rope'));
    await waitFor(() => expect(works()).toEqual([]));
  });

  it('shows a reader the progress without actions', async () => {
    const { container } = setUp({ viewerCanEdit: false, play: { crafting: { 'supply-tar-rope-1': rope(2) } } });
    const region = await group();

    expect(within(region).getByText('2 of 5 days')).toBeInTheDocument();
    expect(within(region).getByText('3 days left')).toBeInTheDocument();
    expect(within(region).queryByRole('button', { name: /day|Craft|Cancel|cost/ })).not.toBeInTheDocument();
    expect(within(region).queryByRole('spinbutton')).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('shows a reader no empty group', async () => {
    setUp({ viewerCanEdit: false });

    await screen.findByRole('table', { name: 'Equipment' });
    expect(screen.queryByRole('heading', { name: 'Crafting' })).not.toBeInTheDocument();
  });
});
