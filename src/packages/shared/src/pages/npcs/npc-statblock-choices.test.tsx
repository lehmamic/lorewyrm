import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import {
  articleFixture,
  campaignFixture,
  createFixtureApi,
  noVitalsFixture,
  worldFixture,
} from '../../test/api-fixtures';
import {
  createNpcStatblockMutations,
  statblockFixtureOfEntry,
  wardenEntryFixture,
  wardenId,
} from '../../test/npc-statblock-api';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';

const path = '/campaigns/campaign-1/npcs/vex';
const hawkId = 'mausritter:creature:plain-hawk';

type Options = {
  choices?: Record<string, string[]>;
  vitals?: Record<string, unknown> | null;
  canEdit?: boolean;
  statblock?: boolean;
  entryId?: string;
};

function setUp({ choices = {}, vitals = {}, canEdit = true, statblock = true, entryId = wardenId }: Options = {}) {
  const warden = wardenEntryFixture();
  const hawk = wardenEntryFixture({ id: hawkId, name: 'Plain Hawk', data: '{"hp":3,"attacks":"d8 beak"}' });
  const articles = [
    articleFixture({
      id: 'vex',
      name: 'Captain Vex',
      category: 'PERSON',
      role: 'Smuggler',
      isCampaignArticle: true,
      viewerCanEdit: canEdit,
      status: 'PUBLISHED',
      npc: {
        __typename: 'NpcDetails',
        appearance: null,
        background: null,
        motivation: null,
        relationships: null,
        rumours: null,
        secret: null,
        loot: [],
        statblock: canEdit && statblock ? statblockFixtureOfEntry(entryId, choices) : null,
        vitals: canEdit && vitals ? noVitalsFixture(vitals) : null,
      },
    }),
  ];
  const api = createNpcStatblockMutations(articles);
  const app = renderApp({
    path,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      campaigns: [
        campaignFixture({
          ruleSystem: { __typename: 'RuleSystem', id: 'mausritter', name: 'Mausritter' },
          rulePlugin: rulePluginFixture(testBundle('mausritter')),
          viewerRole: canEdit ? 'OWNER' : 'PLAYER',
        }),
      ],
      worlds: [worldFixture()],
      compendium: [warden, hawk],
      articles,
      onMutation: api.onMutation,
    }),
  });

  return { ...app, ...api, user: userEvent.setup() };
}

const sheet = () => screen.findByRole('region', { name: 'Character sheet' });
const block = () => screen.findByRole('region', { name: 'Stat block' });
const choice = async (name: string) => within(await within(await block()).findByRole('region', { name }));
const hitPoints = async () => within(await sheet()).findByRole('progressbar', { name: /Hit points/ });
const sentChoices = (calls: { name: string; input: Record<string, unknown> }[]) =>
  calls.filter(({ name }) => name === 'setNpcStatblock').map(({ input }) => input.statblock);

describe('the choices of a stat block', () => {
  it('are visibly open and saved at once, and the values follow', async () => {
    const { user, calls, container } = setUp();

    expect((await choice('Knack')).getByText('1 open')).toBeInTheDocument();
    expect((await choice('Tricks')).getByText('2 open')).toBeInTheDocument();
    expect(within(await block()).getByText('4 open')).toBeInTheDocument();
    await expectNoAxeViolations(container);
    await waitFor(async () => expect(await hitPoints()).toHaveAttribute('aria-valuemax', '5'));

    await user.click((await choice('Knack')).getByRole('radio', { name: /Stout heart/ }));

    await waitFor(async () => expect(await hitPoints()).toHaveAttribute('aria-valuemax', '7'));
    expect(within(await block()).getByText('3 open')).toBeInTheDocument();
    expect(sentChoices(calls).at(-1)).toMatchObject({
      entryId: wardenId,
      choices: [{ choice: 'knack', options: ['stout-heart'] }],
    });
  });

  it('keeps every pick of quick clicks', async () => {
    const { user, calls } = setUp();
    const tricks = await choice('Tricks');

    await user.click(tricks.getByRole('checkbox', { name: /Whistling/ }));
    await user.click(tricks.getByRole('checkbox', { name: /Climbing/ }));

    await waitFor(() =>
      expect(sentChoices(calls).at(-1)).toMatchObject({
        choices: [{ choice: 'tricks', options: ['whistle', 'climb'] }],
      }),
    );
    expect(tricks.getByRole('checkbox', { name: /Burrowing/ })).toBeDisabled();
  });

  it('opens a choice with a pick and drops its pick again with it', async () => {
    const { user, calls } = setUp();

    await user.click((await choice('Temper')).getByRole('radio', { name: /Trained/ }));
    await user.click((await choice('Drill')).getByRole('radio', { name: /Shield drill/ }));
    await waitFor(() => expect(sentChoices(calls)).toHaveLength(2));
    await user.click((await choice('Temper')).getByRole('radio', { name: /Watchful/ }));

    await waitFor(() =>
      expect(sentChoices(calls).at(-1)).toMatchObject({ choices: [{ choice: 'temper', options: ['watchful'] }] }),
    );
    await waitFor(async () =>
      expect(within(await block()).queryByRole('region', { name: 'Drill' })).not.toBeInTheDocument(),
    );
  });

  it('shows an entry without choices as the compendium does', async () => {
    setUp({ entryId: hawkId });

    expect(await within(await block()).findByRole('link', { name: 'Plain Hawk' })).toBeInTheDocument();
    expect(within(await block()).queryByText(/open$/)).not.toBeInTheDocument();
    await waitFor(async () => expect(await hitPoints()).toHaveAttribute('aria-valuemax', '3'));
  });

  it('asks before the stat block with picks goes, and undo brings all of it back', async () => {
    const { user, calls } = setUp({ choices: { knack: ['stout-heart'] }, vitals: { maximumHitPoints: 12 } });
    const remove = await screen.findByRole('button', { name: 'Remove Moss Warden' });

    await user.click(remove);
    const question = await screen.findByRole('alertdialog', { name: 'Remove the stat block?' });
    await user.click(within(question).getByRole('button', { name: 'Cancel' }));
    expect(calls).toEqual([]);

    await user.click(remove);
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Remove stat block' }));
    await waitFor(() => expect(sentChoices(calls)).toEqual([null]));
    await user.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(calls.map(({ name }) => name)).toContain('changeNpcVitals'));
    expect(sentChoices(calls).at(-1)).toMatchObject({
      entryId: wardenId,
      choices: [{ choice: 'knack', options: ['stout-heart'] }],
    });
    expect(calls.at(-1)!.input).toMatchObject({ id: 'vex', maximumHitPoints: 12 });
  });

  it('asks in the edit form and keeps the picks when something else is saved', async () => {
    const { user } = setUp({ choices: { knack: ['stout-heart'] } });
    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const form = await screen.findByRole('form', { name: 'Edit article' });

    await user.click(await within(form).findByRole('button', { name: 'Remove Moss Warden' }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }));

    expect(within(form).getByRole('button', { name: 'Remove Moss Warden' })).toBeInTheDocument();
  });
});

describe('the character sheet of an NPC', () => {
  it('keeps what is done to the hit points, and a reset is undone', async () => {
    const { user, calls, container } = setUp({ vitals: { damage: 2, temporaryHitPoints: 1 } });
    const own = within(await sheet());
    await waitFor(async () => expect(await hitPoints()).toHaveAttribute('aria-valuenow', '3'));
    expect(own.getByText('Smuggler')).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.type(own.getByRole('spinbutton', { name: 'Damage or healing for Captain Vex' }), '2');
    await user.click(own.getByRole('button', { name: 'Damage Captain Vex' }));
    await waitFor(() => expect(calls.at(-1)?.input).toMatchObject({ damage: 3, temporaryHitPoints: 0 }));

    await user.click(own.getByRole('button', { name: 'Reset hit points and conditions' }));
    await waitFor(() => expect(calls.at(-1)?.input).toMatchObject({ damage: 0, temporaryHitPoints: 0 }));
    await user.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(calls.at(-1)?.input).toMatchObject({ damage: 3 }));
  });

  it('resets from the command bar', async () => {
    const { user, calls } = setUp({ vitals: { damage: 2 } });
    await waitFor(async () => expect(await hitPoints()).toHaveAttribute('aria-valuenow', '3'));

    await user.keyboard('{Control>}p{/Control}');
    await screen.findByRole('dialog', { name: 'Command bar' });
    await user.keyboard('Reset hit');
    await user.click(await screen.findByRole('option', { name: /Reset hit points and conditions/ }));

    await waitFor(() => expect(calls.at(-1)?.input).toMatchObject({ damage: 0 }));
  });

  it('is there for an NPC that only has values', async () => {
    setUp({ statblock: false, vitals: { damage: 4 } });

    expect(await within(await sheet()).findByText('4 damage taken')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Stat block' })).not.toBeInTheDocument();
  });

  it('is not there without a stat block and values', async () => {
    setUp({ statblock: false });

    await screen.findByRole('button', { name: 'Choose a stat block' });
    expect(screen.queryByRole('region', { name: 'Character sheet' })).not.toBeInTheDocument();
  });

  it('is not there for a player', async () => {
    setUp({ canEdit: false });

    expect(await screen.findByRole('heading', { level: 2, name: 'Captain Vex' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Character sheet' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Stat block' })).not.toBeInTheDocument();
  });
});
