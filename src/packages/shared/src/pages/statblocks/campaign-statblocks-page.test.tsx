import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { PluginBundle } from '@lorewyrm/plugin-api';

import { Locale } from '../../i18n/locale';
import type { PluginHost } from '../../rule-engine/plugin-host';
import {
  campaignFixture,
  createFixtureApi,
  type FixtureApiOptions,
  type StatblockFixture,
  statblockFixture,
} from '../../test/api-fixtures';
import { caveToad, entryFixture } from '../../test/compendium-fixtures';
import { deferred } from '../../test/deferred';
import { findUndoButton } from '../../test/find-undo-button';
import { renderApp } from '../../test/render-app';
import {
  createTestPluginHost,
  rulePluginFixture,
  testBundle,
  testBundleWithPackEntries,
} from '../../test/test-plugin-host';
import { isInAppTheme, scopeOf, surfaceOf, testSurface, themed } from '../../test/themed-plugin';

const list = '/campaigns/campaign-1/statblocks';
const page = `${list}/statblock-1`;
const dnd = testBundleWithPackEntries('dnd-2024');

const guardData = {
  size: 'medium',
  type: 'Humanoid',
  cr: '1/2',
  ac: 14,
  hp: 11,
  abilities: { str: { score: 13 }, dex: { score: 12 } },
  actions: '***Spear.*** The guard stabs.',
};
const guard = () => statblockFixture({ data: JSON.stringify(guardData) });

function uniqueFixture(own: Record<string, unknown> = { cr: '2' }) {
  return statblockFixture({
    name: 'One-Eye',
    data: JSON.stringify(own),
    baseStatblockId: 'statblock-2',
    view: {
      __typename: 'StatblockView',
      data: JSON.stringify({ ...guardData, ...own }),
      baseData: JSON.stringify(guardData),
      baseName: 'Harbour Guard',
      isBaseAvailable: true,
      summary: 'CR 2 · 450 XP',
    },
  });
}

type Call = { name: string; variables: Record<string, unknown> };

function setUp(
  path: string,
  statblocks: StatblockFixture[],
  {
    bundle = dnd,
    locale,
    campaign = {},
    message,
    template = {},
  }: {
    bundle?: PluginBundle;
    locale?: Locale;
    campaign?: Partial<Record<string, unknown>>;
    message?: string;
    template?: Record<string, unknown>;
  } = {},
) {
  const calls: Call[] = [];
  const onMutation: FixtureApiOptions['onMutation'] = (operation, variables) => {
    const name = operation.replace(/^use|Mutation$/g, '');
    const field = name[0]!.toLowerCase() + name.slice(1);
    calls.push({ name: field, variables });
    if (message) {
      const error = { __typename: 'ValidationError', __isError: 'ValidationError', message };
      return { [field]: { statblock: null, errors: [error] } };
    }
    if (field === 'deleteStatblock') {
      return { [field]: { id: variables.id, errors: null } };
    }
    const index = statblocks.findIndex(({ id }) => id === variables.id);
    const statblock =
      field === 'updateStatblock'
        ? statblockFixture({ ...statblocks[index], name: variables.name, data: variables.data })
        : (statblocks[index] ?? statblockFixture({ id: 'statblock-9', name: variables.name ?? 'Cave Toad' }));
    if (index < 0) {
      statblocks.push(statblock);
    } else {
      statblocks[index] = statblock;
    }
    return { [field]: { statblock, errors: null } };
  };
  const app = renderApp({
    path,
    locale,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      campaigns: [campaignFixture({ rulePlugin: rulePluginFixture(bundle), statblocks, ...campaign })],
      compendium: [caveToad],
      onMutation,
      onQuery: () => ({
        statblockTemplate: { __typename: 'StatblockTemplate', name: null, data: JSON.stringify(template) },
      }),
    }),
  });

  return { ...app, user: userEvent.setup(), calls };
}

async function edit(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Edit' }));
  return screen.findByRole('form', { name: 'Edit stat block' });
}

function savedData(calls: Call[]) {
  return JSON.parse(calls.at(-1)!.variables.data as string) as Record<string, unknown>;
}

describe('CampaignStatblocksPage', () => {
  it('restores the filter from the URL and keeps it in the links', async () => {
    setUp(`${list}?q=eye`, [guard(), { ...uniqueFixture(), id: 'statblock-2' }]);

    expect(await screen.findByRole('searchbox', { name: 'Filter stat blocks' })).toHaveValue('eye');
    const items = within(screen.getByRole('list', { name: 'Stat blocks' })).getAllByRole('link');
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveAttribute('href', `${list}/statblock-2?q=eye`);
  });

  it('gives the rule plugin the open entry and otherwise the one of its pack', async () => {
    const describeStatblock = vi
      .fn<PluginHost['describeStatblock']>()
      .mockResolvedValue({ summary: '', facts: [], scores: [], sections: [], values: {} });
    const { fetchGraphQL } = renderApp({
      path: page,
      pluginHost: createTestPluginHost({ describeStatblock }),
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture({ rulePlugin: rulePluginFixture(dnd), statblocks: [guard()] })],
        compendium: [entryFixture({ id: 'dnd-2024:skill:stealth', type: 'skill', name: 'Sneaking' })],
      }),
    });

    await waitFor(() => expect(describeStatblock).toHaveBeenCalled());
    const { entries } = describeStatblock.mock.lastCall![2]!;
    const found = await entries!.resolve(['dnd-2024:skill:stealth', 'dnd-2024:skill:arcana']);

    expect(Object.values(found).map((entry) => entry?.name.en)).toEqual(['Sneaking', 'Arcana']);
    expect(fetchGraphQL).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: expect.objectContaining({ campaignId: 'campaign-1', onlyUnlocked: true }) as unknown,
      }),
    );
  });

  it('offers a retry when the rules cannot be loaded', async () => {
    const user = userEvent.setup();
    const failures = { left: 1 };
    const { container } = renderApp({
      path: page,
      createPluginHost: () => createTestPluginHost([]),
      fetchGraphQL: createFixtureApi({
        campaigns: [
          campaignFixture({
            rulePlugin: rulePluginFixture(dnd),
            statblocks: [
              statblockFixture({ data: JSON.stringify({ ...guardData, skills: [{ id: 'stealth', bonus: 5 }] }) }),
            ],
          }),
        ],
        onQuery: (name): Record<string, unknown> => {
          if (name === 'loadRuleEntriesByIdsQuery' && failures.left-- > 0) {
            throw new Error('offline');
          }
          return {};
        },
      }),
    });

    expect(await screen.findByText('The rule system could not be loaded')).toBeInTheDocument();
    expect(screen.queryByText('The stat block could not be shown')).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('1/2 (100 XP; PB +2)')).toBeInTheDocument();
    expect(screen.queryByText('The rule system could not be loaded')).not.toBeInTheDocument();
  });

  it('tells a failure of the rules apart from a failed load', async () => {
    renderApp({
      path: page,
      pluginHost: createTestPluginHost({ describeStatblock: () => Promise.reject(new Error('broken')) }),
      fetchGraphQL: createFixtureApi({
        campaigns: [campaignFixture({ rulePlugin: rulePluginFixture(dnd), statblocks: [guard()] })],
      }),
    });

    expect(await screen.findByText('The stat block could not be shown')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  it('shows only the stat block in read mode', async () => {
    const { container } = setUp(page, [guard()]);

    expect(await screen.findByRole('heading', { level: 2, name: 'Harbour Guard' })).toBeInTheDocument();
    expect(await screen.findByText('1/2 (100 XP; PB +2)')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Actions' })).toBeInTheDocument();
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Notes' })).not.toBeInTheDocument();
    expect(
      await within(screen.getByRole('region', { name: 'Used by' })).findByText('No NPC uses this stat block yet.'),
    ).toBeInTheDocument();
    const modes = screen.getByRole('navigation', { name: 'Campaign modes' });
    expect(within(modes).getByRole('link', { name: 'Plan' })).toHaveAttribute('aria-current', 'true');
    const planning = await screen.findByRole('navigation', { name: 'Planning' });
    expect(within(planning).getByRole('link', { name: 'Stat blocks' })).toHaveAttribute('aria-current', 'page');
    await expectNoAxeViolations(container);
  });

  it('shows its measures in the units of the user', async () => {
    window.localStorage.setItem('dm-tool-measurement-system', 'metric');
    setUp(page, [statblockFixture({ data: JSON.stringify({ ...guardData, speed: '30 ft., Fly 60 ft.' }) })]);

    expect(await screen.findByText('9 m, Fly 18 m')).toBeInTheDocument();
  });

  it('filters the list', async () => {
    const { user } = setUp(list, [guard(), statblockFixture({ id: 'statblock-2', name: 'Old Toad' })]);

    const items = await screen.findByRole('list', { name: 'Stat blocks' });
    expect(within(items).getAllByRole('link')).toHaveLength(2);
    expect(within(items).getByRole('link', { name: /Harbour Guard/ })).toHaveTextContent('CR 1/2 · 100 XP');

    await user.type(screen.getByRole('searchbox', { name: 'Filter stat blocks' }), 'toad');
    expect(screen.queryByRole('link', { name: /Harbour Guard/ })).not.toBeInTheDocument();
    await user.type(screen.getByRole('searchbox', { name: 'Filter stat blocks' }), 'x');
    expect(screen.getByText('No stat block matches.')).toBeInTheDocument();
  });

  it('edits the fields, follows the challenge rating and saves', async () => {
    const { container, user, calls } = setUp(page, [guard()]);
    const form = await edit(user);
    await expectNoAxeViolations(container);

    await user.click(within(form).getByRole('combobox', { name: 'Challenge rating' }));
    await user.click(await screen.findByRole('option', { name: '5 (1,800 XP)' }));
    const preview = screen.getByRole('region', { name: 'Stat block preview' });
    expect(await within(preview).findByText('5 (1,800 XP; PB +3)')).toBeInTheDocument();

    await user.click(within(form).getByRole('checkbox', { name: 'Strength: Save proficiency' }));
    const armor = within(form).getByRole('spinbutton', { name: 'Armor class' });
    await user.clear(armor);
    await user.type(armor, '17');
    await user.click(within(form).getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(calls.map(({ name }) => name)).toEqual(['updateStatblock']);
    expect(savedData(calls)).toEqual({ ...guardData, cr: '5', ac: 17, saves: ['str'] });
    expect(calls[0]!.variables).toMatchObject({ stateVersion: '1.0.0' });
  });

  it('says when a stat block could not be converted to the new version', async () => {
    const migrationHold = {
      __typename: 'MigrationHold',
      reason: 'FAILED',
      targetVersion: '1.1.0',
      since: '2026-12-01T09:00:00Z',
    };
    const { container } = setUp(page, [statblockFixture({ data: JSON.stringify(guardData), migrationHold })]);

    expect(
      await screen.findByText('This stat block is not converted to version 1.1.0 of the rules'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('edits skills as rows with suggested bonuses', async () => {
    const { user, calls } = setUp(page, [guard()]);
    const form = await edit(user);
    const add = within(form).getByRole('button', { name: 'Add to Skills' });

    await waitFor(() => expect(screen.getByText('1/2 (100 XP; PB +2)')).toBeInTheDocument());
    await user.click(add);
    await user.click(await screen.findByRole('option', { name: 'Stealth' }));
    const skills = within(form).getByRole('list', { name: 'Skills' });
    expect(within(skills).getByRole('spinbutton', { name: 'Stealth bonus' })).toHaveValue('3');
    expect(within(skills).getByRole('button', { name: 'Stealth: Proficient +3' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(within(skills).getByRole('button', { name: 'Stealth: Expertise +5' }));
    expect(within(skills).getByRole('spinbutton', { name: 'Stealth bonus' })).toHaveValue('5');

    await user.click(add);
    await user.click(await screen.findByRole('option', { name: 'Athletics' }));
    await user.click(within(skills).getByRole('button', { name: 'Remove Athletics' }));
    expect(add).toHaveFocus();

    await user.click(within(form).getByRole('button', { name: 'Save' }));
    await screen.findByRole('button', { name: 'Edit' });
    expect(savedData(calls).skills).toEqual([{ id: 'stealth', bonus: 5 }]);
  });

  it('keeps the form open when saving fails', async () => {
    const { user } = setUp(page, [guard()], { message: 'The stat block is not valid.' });
    const form = await edit(user);

    await user.click(within(form).getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('The stat block is not valid.')).toBeInTheDocument();
    expect(form).toBeInTheDocument();
  });

  it('marks and resets what a unique opponent changes', async () => {
    const { user, calls } = setUp(page, [uniqueFixture({ cr: '2', ac: 16 })]);
    expect(await screen.findByRole('link', { name: 'Based on Harbour Guard' })).toHaveAttribute(
      'href',
      `${list}/statblock-2`,
    );
    const form = await edit(user);

    expect(within(form).getByText('Changed, base: 14')).toBeInTheDocument();
    expect(within(form).getByRole('spinbutton', { name: 'Hit points' })).toHaveValue('11');
    await user.click(within(form).getByRole('button', { name: 'Reset Armor class to the base' }));
    expect(within(form).getByRole('spinbutton', { name: 'Armor class' })).toHaveValue('14');

    await user.click(within(form).getByRole('button', { name: 'Save' }));
    await screen.findByRole('button', { name: 'Edit' });
    expect(savedData(calls)).toEqual({ cr: '2' });
    expect(calls[0]!.variables).toMatchObject({ baseStatblockId: 'statblock-2', baseEntryId: null });
  });

  it('detaches a unique opponent with all its values', async () => {
    const { user, calls } = setUp(page, [uniqueFixture()]);
    const form = await edit(user);

    await user.click(within(form).getByRole('button', { name: 'Detach from the base' }));
    await user.click(within(form).getByRole('button', { name: 'Save' }));
    await screen.findByRole('button', { name: 'Edit' });

    expect(savedData(calls)).toEqual({ ...guardData, cr: '2' });
    expect(calls[0]!.variables).toMatchObject({ baseStatblockId: null, baseEntryId: null });
  });

  it('saves the base the draft was built on when someone else changes it in between', async () => {
    const statblocks = [uniqueFixture()];
    const { user, calls } = setUp(page, statblocks);
    const form = await edit(user);
    statblocks[0] = { ...statblocks[0]!, name: 'Two-Eyes', baseStatblockId: 'statblock-3' };
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByRole('link', { name: /Two-Eyes/ })).toBeInTheDocument();

    await user.click(within(form).getByRole('button', { name: 'Save' }));
    await screen.findByRole('button', { name: 'Edit' });

    expect(calls[0]!.variables).toMatchObject({ name: 'One-Eye', baseStatblockId: 'statblock-2', baseEntryId: null });
  });

  it('explains a missing base', async () => {
    const unique = uniqueFixture();
    setUp(page, [
      {
        ...unique,
        view: { ...unique.view, data: unique.data, baseData: null, baseName: null, isBaseAvailable: false },
      },
    ]);

    expect(await screen.findByText('The base of this stat block is not available')).toBeInTheDocument();
    expect(await screen.findByText('2 (450 XP; PB +2)')).toBeInTheDocument();
  });

  it('deletes at once and restores on undo', async () => {
    const { user, router, calls } = setUp(page, [guard()]);

    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Harbour Guard deleted')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(list);

    await user.click(screen.getByRole('button', { name: /Undo/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe(page));
    expect(calls.map(({ name }) => name)).toEqual(['deleteStatblock', 'restoreStatblock']);
  });

  it('takes a deleted stat block off the list while the list is still loading', async () => {
    const statblocks = [guard(), statblockFixture({ id: 'statblock-2', name: 'Cave Toad' })];
    const answer = createFixtureApi({
      campaigns: [campaignFixture({ rulePlugin: rulePluginFixture(dnd), statblocks })],
      onMutation: (_, { id }) => {
        statblocks.shift();
        return { deleteStatblock: { id, errors: null } };
      },
    });
    let release: (() => void) | undefined;
    let isHeld = false;
    const { router } = renderApp({
      path: list,
      createPluginHost: () => createTestPluginHost([]),
      fetchGraphQL: async (request) => {
        const response = structuredClone(await answer(request));
        if (isHeld && request.query.startsWith('query campaignStatblocksPageQuery')) {
          isHeld = false;
          await new Promise<void>((resolve) => (release = resolve));
        }
        return response;
      },
    });
    const user = userEvent.setup();
    await screen.findByRole('link', { name: /Harbour Guard/ });
    await act(() => router.navigate(`${page}/print`));
    await screen.findByRole('link', { name: 'Back' });
    isHeld = true;
    await user.click(screen.getByRole('link', { name: 'Back' }));
    await waitFor(() => expect(release).toBeDefined());

    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(statblocks).toHaveLength(1));
    release!();

    await waitFor(() => expect(router.state.location.pathname).toBe(list));
    await waitFor(() => expect(screen.queryByRole('link', { name: /Harbour Guard/ })).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: /Cave Toad/ })).toBeInTheDocument();
  });

  it('keeps the search after a delete', async () => {
    const { user, router } = setUp(`${page}?q=guard`, [guard()]);

    await user.click(await screen.findByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(router.state.location).toMatchObject({ pathname: list, search: '?q=guard' }));
    expect(screen.getByRole('searchbox', { name: 'Filter stat blocks' })).toHaveValue('guard');
  });

  const openForm = async (user: ReturnType<typeof userEvent.setup>, label = 'New stat block') => {
    const button = await screen.findByRole('button', { name: label });
    // Why: the form suspends on its query, and React drops that retry unless the act around the click is awaited.
    await act(() => user.click(button));
    return screen.findByRole('form', { name: label });
  };

  it('creates an empty stat block with the values from the form', async () => {
    const { user, router, calls, container } = setUp(list, [], { template: { hp: 7 } });

    const form = await openForm(user);
    expect(within(form).getByRole('textbox', { name: /^Name/ })).toHaveFocus();
    await user.type(within(form).getByRole('textbox', { name: /^Name/ }), 'Guard');
    const hitPoints = within(form).getByRole('spinbutton', { name: 'Hit points' });
    expect(hitPoints).toHaveValue('7');
    await user.clear(hitPoints);
    await user.type(hitPoints, '11');
    await user.tab();
    expect(calls).toEqual([]);
    await expectNoAxeViolations(container);
    await user.click(within(form).getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(`${list}/statblock-9`));
    expect(calls).toMatchObject([
      {
        name: 'createStatblock',
        variables: {
          campaignId: 'campaign-1',
          name: 'Guard',
          baseEntryId: null,
          baseStatblockId: null,
          copiedFromEntryId: null,
        },
      },
    ]);
    expect(savedData(calls)).toEqual({ hp: 11 });
  });

  it('starts with the values of a monster in the current language', async () => {
    const { user, calls, fetchGraphQL } = setUp(list, [guard()], {
      locale: Locale.German,
      template: { hp: 7 },
    });

    const form = await openForm(user, 'Neuer Statblock');
    await user.click(within(form).getByRole('radio', { name: /Kopie eines Monsters/ }));
    expect(within(form).getByRole('button', { name: 'Erstellen' })).toBeDisabled();
    expect(within(form).queryByRole('option', { name: 'Harbour Guard' })).not.toBeInTheDocument();
    await user.click(await within(form).findByRole('option', { name: /Cave Toad/ }));
    await waitFor(() => expect(within(form).getByRole('textbox', { name: /^Name/ })).toHaveValue('Cave Toad'));
    await user.click(within(form).getByRole('button', { name: 'Erstellen' }));
    const requests = (query: string) =>
      vi.mocked(fetchGraphQL).mock.calls.filter(([request]) => request.query.includes(`query ${query}`));
    expect(requests('useEntrySearchQuery')).not.toHaveLength(0);
    expect(requests('useEntrySearchQuery').every(([{ variables }]) => variables.onlyUnlocked === true)).toBe(true);
    expect(requests('newStatblockQuery').at(-1)![0].variables).toMatchObject({ entryId: caveToad.id, locale: 'de' });

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toMatchObject({
      name: 'createStatblock',
      variables: { name: 'Cave Toad', copiedFromEntryId: caveToad.id, baseEntryId: null },
    });
    expect(savedData(calls)).toEqual({ hp: 7 });
  });

  it('bases a unique opponent on an own stat block or a monster', async () => {
    const { user, calls } = setUp(list, [guard(), { ...uniqueFixture(), id: 'statblock-3' }], {
      template: { hp: 7 },
    });

    const form = await openForm(user);
    await user.click(within(form).getByRole('radio', { name: /Unique opponent/ }));
    await user.type(within(form).getByRole('textbox', { name: /^Name/ }), 'Scar');
    expect(await within(form).findByRole('option', { name: /Cave Toad/ })).toBeInTheDocument();
    expect(within(form).queryByRole('option', { name: /One-Eye/ })).not.toBeInTheDocument();
    await user.click(within(form).getByRole('option', { name: /Harbour Guard/ }));
    expect(await within(form).findByText('Selected: Harbour Guard')).toBeInTheDocument();
    await expectNoAxeViolations(form);
    await user.click(within(form).getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]!.variables).toMatchObject({
      name: 'Scar',
      baseEntryId: null,
      baseStatblockId: 'statblock-1',
      copiedFromEntryId: null,
    });
    expect(savedData(calls)).toEqual({});
  });

  it('keeps what is typed while the values of a monster load', async () => {
    const { user, fetchGraphQL } = setUp(list, [], { template: { hp: 7 } });
    const form = await openForm(user);
    await user.click(within(form).getByRole('radio', { name: /Copy of a monster/ }));
    const toad = await within(form).findByRole('option', { name: /Cave Toad/ });
    const answer = deferred<void>();
    const respond = vi.mocked(fetchGraphQL).getMockImplementation()!;
    vi.mocked(fetchGraphQL).mockImplementation(async (request) => {
      if (request.query.includes('query newStatblockQuery')) {
        await answer.promise;
      }
      return respond(request);
    });

    await user.click(toad);
    await user.type(within(form).getByRole('textbox', { name: /^Name/ }), 'My toad');
    await act(async () => {
      answer.resolve();
      await answer.promise;
    });

    expect(await within(form).findByText('Selected: Cave Toad')).toBeInTheDocument();
    expect(within(form).getByRole('textbox', { name: /^Name/ })).toHaveValue('My toad');
  });

  it('brings back own values that another start replaced', async () => {
    const { user } = setUp(list, [], { template: { hp: 7 } });

    const form = await openForm(user);
    const hitPoints = () => within(form).getByRole('spinbutton', { name: 'Hit points' });
    await user.clear(hitPoints());
    await user.type(hitPoints(), '11');
    await user.tab();
    await user.click(within(form).getByRole('radio', { name: /Copy of a monster/ }));
    await user.click(await within(form).findByRole('option', { name: /Cave Toad/ }));
    await waitFor(() => expect(hitPoints()).toHaveValue('7'));

    await user.type(within(form).getByRole('textbox', { name: /^Name/ }), ' King');
    await user.click(await findUndoButton(screen.getByText('Replaced the values').closest('li')!));
    expect(hitPoints()).toHaveValue('11');
    expect(within(form).getByRole('textbox', { name: /^Name/ })).toHaveValue('Cave Toad King');
  });

  it('works with the fields of another rule system', async () => {
    const { user } = setUp(page, [statblockFixture({ data: '{"hp":4,"attributes":{"str":{"score":9}}}' })], {
      bundle: testBundle('mausritter'),
    });
    const form = await edit(user);

    expect(within(form).getByRole('spinbutton', { name: 'Hit protection' })).toHaveValue('4');
    expect(within(form).getByRole('spinbutton', { name: 'STR' })).toHaveValue('9');
    expect(within(form).queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('explains a rule system without stat blocks', async () => {
    setUp(list, [], { bundle: testBundle('shadowrun-6') });

    expect(await screen.findByText('The rule system of this campaign has no stat blocks yet')).toBeInTheDocument();
  });

  it('keeps the stat blocks from players', async () => {
    setUp(list, [guard()], { campaign: { viewerRole: 'PLAYER', viewerCanEdit: false } });

    expect(await screen.findByText('Only the game masters see the stat blocks')).toBeInTheDocument();
    expect(screen.queryByText('Harbour Guard')).not.toBeInTheDocument();
  });

  it('does not show a stat block of another campaign', async () => {
    setUp(page, [statblockFixture({ campaignId: 'campaign-2' })]);

    expect(await screen.findByText('This stat block was not found')).toBeInTheDocument();
  });
});

describe('the stat block of a rule system with a theme', () => {
  it('shows the card in the theme and keeps its actions neutral', async () => {
    setUp(page, [guard()], { bundle: themed(dnd) });

    const abilities = await screen.findByRole('list', { name: 'Abilities' });
    expect(surfaceOf(abilities)).toBe(testSurface.dark);
    expect(scopeOf(screen.getByRole('heading', { level: 2, name: 'Harbour Guard' }))).not.toBeNull();
    const edit = screen.getByRole('button', { name: 'Edit' });
    expect(isInAppTheme(edit)).toBe(true);
    expect(isInAppTheme(screen.getByRole('link', { name: 'Print card' }))).toBe(true);
    expect(isInAppTheme(screen.getByRole('button', { name: 'Delete' }))).toBe(true);
  });

  it('shows only the preview of the editor in the theme', async () => {
    const { user } = setUp(page, [guard()], { bundle: themed(dnd) });
    const form = await edit(user);

    expect(scopeOf(await within(form).findByRole('list', { name: 'Abilities' }))).not.toBeNull();
    expect(scopeOf(within(form).getByRole('button', { name: 'Save' }))).toBeNull();
    expect(scopeOf(within(form).getByRole('textbox', { name: 'Name' }))).toBeNull();
  });
});
