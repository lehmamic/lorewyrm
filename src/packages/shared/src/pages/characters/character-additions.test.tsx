import { screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import type { RouteObject } from 'react-router';
import type { GraphQLResponse } from 'relay-runtime';
import { describe, expect, it } from 'vitest';

import { TooltipProvider } from '@lorewyrm/design-system';
import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterDraft, DerivedStats } from '@lorewyrm/plugin-api';

import { CharacterPeek } from '../../characters/character-peek';
import { Locale } from '../../i18n/locale';
import { SideToolsProvider } from '../../side-tools/side-tools-provider';
import {
  campaignFixture,
  type CharacterFixture,
  characterFixture,
  createFixtureApi,
  workflowDraftFixture,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { clickOutsideAct } from '../../test/click-outside-act';
import { abortedPluginAnswer, answering } from '../../test/failed-answers';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';
import { autosaveDelay } from '../../workflows/use-workflow-draft';

const path = '/campaigns/campaign-1/characters/character-1';
const reedFerry = testBundle('reed-ferry');
const marsh = 'reed-ferry:tongue:marsh-cant';
const heron = 'reed-ferry:tongue:heron-call';
const eel = 'reed-ferry:tongue:eel-murmur';
const otter = 'reed-ferry:keepsake:otter-charm';
const tonguesKey = 'reed-ferry:crew:pole#tongues';
const hero: CharacterDraft = {
  systemId: 'reed-ferry',
  level: 1,
  values: { reach: 1 },
  choices: { [tonguesKey]: { entries: [marsh] } },
  entries: [{ id: 'reed-ferry:crew:pole' }],
};

type Addition = { entryId: string; role: string | null; note: string | null; isFromGameMaster: boolean };

const addition = (entryId: string, overrides: Partial<Addition> = {}): Addition => ({
  entryId,
  role: 'speaker',
  note: null,
  isFromGameMaster: true,
  ...overrides,
});

type Options = {
  character?: Partial<CharacterFixture>;
  routes?: RouteObject[];
  path?: string;
  locale?: Locale;
  refusal?: string;
  stats?: DerivedStats;
  answers?: Record<string, GraphQLResponse>;
  isAdded?: boolean;
};

function setUp({
  character = {},
  path: at = path,
  routes,
  locale,
  refusal,
  stats,
  answers = {},
  isAdded,
}: Options = {}) {
  const rulePlugin = rulePluginFixture(reedFerry);
  const characters = [
    characterFixture({
      name: 'Aria',
      status: 'ACTIVE',
      state: JSON.stringify(hero),
      draft: null,
      viewerAdditionAccess: 'ALL',
      calculation: {
        __typename: 'CharacterCalculation',
        pluginVersion: reedFerry.manifest.version,
        stats: JSON.stringify({ values: { reach: 1 } } satisfies DerivedStats),
        rolls: '[]',
      },
      rulePlugin,
      ...character,
    }),
  ];
  const drafts = createCharacterMutations(characters, hero, rulePlugin);
  let removed: Addition[] = [];
  const sent: { name: string; input: Record<string, unknown> }[] = [];
  const onMutation = (name: string, variables: Record<string, unknown>) => {
    const input = variables.input as { entryId: string; kindId?: string; note?: string | null; way?: string };
    const current = characters[0]!;
    const additions = current.additions as Addition[];
    if (name === 'useAddCharacterAdditionMutation') {
      sent.push({ name: 'add', input });
      if (refusal) {
        return {
          addCharacterAddition: {
            character: null,
            errors: [{ __typename: 'ValidationError', __isError: 'ValidationError', message: refusal }],
          },
        };
      }
      if (isAdded === false) {
        return { addCharacterAddition: { isAdded, character: current, errors: null } };
      }
      const role = input.kindId === 'tongue' ? 'speaker' : null;
      characters[0] = { ...current, additions: [...additions, addition(input.entryId, { role, note: input.note })] };
      return { addCharacterAddition: { isAdded: input.way ? true : null, character: characters[0], errors: null } };
    }
    if (name === 'useRemoveCharacterAdditionMutation') {
      sent.push({ name: 'remove', input });
      removed = additions.filter(({ entryId }) => entryId === input.entryId);
      characters[0] = { ...current, additions: additions.filter(({ entryId }) => entryId !== input.entryId) };
      return { removeCharacterAddition: { character: characters[0], errors: null } };
    }
    if (name === 'useRestoreCharacterAdditionMutation') {
      sent.push({ name: 'restore', input });
      characters[0] = { ...current, additions: [...additions, ...removed] };
      return { restoreCharacterAddition: { character: characters[0], errors: null } };
    }
    return drafts.onMutation!(name, variables);
  };
  const app = renderApp({
    path: at,
    routes,
    locale,
    createPluginHost: () => createTestPluginHost([], stats ? { deriveStats: () => Promise.resolve(stats) } : {}),
    fetchGraphQL: answering(
      createFixtureApi({
        preferences: {
          theme: 'DARK',
          locale: locale ?? 'en',
          studioHintDismissed: null,
          measurementSystem: null,
          paperFormat: null,
        },
        campaigns: [
          campaignFixture({
            ruleSystem: { __typename: 'RuleSystem', id: 'dnd-2024', name: 'Rules' },
            rulePlugin,
            characters,
          }),
        ],
        onMutation,
      }),
      answers,
    ),
  });
  return { ...app, user: userEvent.setup(), sent, calls: drafts.calls };
}

const addedSection = () => screen.findByRole('region', { name: 'Added entries' });
const sheetSection = (name: string) => screen.findByRole('region', { name });

describe('Added entries of a character', () => {
  it('says in the dialog that the plugin stopped while adding', async () => {
    const { user } = setUp({ answers: { useAddCharacterAdditionMutation: abortedPluginAnswer } });

    await user.click(await screen.findByRole('button', { name: 'Add entry' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add entry' });
    await user.click(await within(dialog).findByRole('radio', { name: 'Eel murmur' }));
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'The rule plugin Reed Rules 1.2.0 could not finish the check. This is not because of your input.',
    );
  });

  it('shows origin and note in the list and in the sheet and derives from them', async () => {
    setUp({ character: { additions: [addition(otter, { role: null, note: 'Found at the weir' })] } });

    const added = await addedSection();
    expect(await within(added).findByText('Otter charm')).toBeInTheDocument();
    expect(added).toHaveTextContent('From the game master · Found at the weir');
    const keepsakes = await sheetSection('Keepsakes');
    expect(keepsakes).toHaveTextContent('From the game master');
    expect(keepsakes).toHaveTextContent('Found at the weir');
    await waitFor(async () => expect(await sheetSection('Abilities')).toHaveTextContent('3'));
  });

  it('marks the entry also when the rule system lists the entries of the sheet itself', async () => {
    const stats = { values: { reach: 1 }, entries: [{ id: marsh }, { id: eel }] };
    setUp({ character: { additions: [addition(eel)] }, stats });

    const tongues = await sheetSection('Tongues');
    await waitFor(() => expect(tongues).toHaveTextContent('Eel murmurFrom the game master'));
    expect(tongues).not.toHaveTextContent('Marsh cantFrom');
  });

  it('says that the owner added it', async () => {
    setUp({ character: { additions: [addition(heron, { isFromGameMaster: false })] } });

    expect(await sheetSection('Tongues')).toHaveTextContent('Added by the owner');
  });

  it('offers only released entries the character does not have and adds one with a note', async () => {
    const { user, sent } = setUp({ character: { additions: [addition(heron)] } });

    await user.click(await screen.findByRole('button', { name: 'Add entry' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add entry' });
    expect(await within(dialog).findByRole('radio', { name: 'Eel murmur' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('radio', { name: 'Marsh cant' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('radio', { name: 'Heron call' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('radio', { name: 'First speech' })).not.toBeInTheDocument();
    await expectNoAxeViolations(document.body);

    await user.type(within(dialog).getByRole('searchbox', { name: 'Search entries' }), 'eel');
    expect(within(dialog).getAllByRole('radio')).toHaveLength(1);
    await user.click(within(dialog).getByRole('radio', { name: 'Eel murmur' }));
    await user.type(within(dialog).getByRole('textbox', { name: 'Note' }), 'From the eels');
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent).toEqual([
      { name: 'add', input: { id: 'character-1', kindId: 'tongue', entryId: eel, note: 'From the eels' } },
    ]);
    expect(await addedSection()).toHaveTextContent('From the eels');
  });

  it.each([
    { way: 'Escape', close: (user: UserEvent) => user.keyboard('{Escape}') },
    { way: 'Cancel', close: (user: UserEvent) => user.click(screen.getByRole('button', { name: 'Cancel' })) },
    { way: 'the close button', close: (user: UserEvent) => user.click(screen.getByRole('button', { name: 'Close' })) },
    {
      way: 'adding an entry',
      close: async (user: UserEvent) => {
        await user.click(await screen.findByRole('radio', { name: 'Eel murmur' }));
        await user.click(screen.getByRole('button', { name: 'Add' }));
      },
    },
  ])('gives the focus back to the button after $way', async ({ close }) => {
    const { user } = setUp();
    (await screen.findByRole('button', { name: 'Add entry' })).focus();
    await user.keyboard('{Enter}');
    await screen.findByRole('dialog', { name: 'Add entry' });

    await close(user);

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add entry' })).toHaveFocus());
  });

  it('shows why the server refused', async () => {
    const { user } = setUp({ refusal: 'The book of this entry is not open here.' });

    await user.click(await screen.findByRole('button', { name: 'Add entry' }));
    await user.click(await screen.findByRole('radio', { name: 'Eel murmur' }));
    await user.click(screen.getByRole('button', { name: 'Add' }));

    const dialog = screen.getByRole('dialog', { name: 'Add entry' });
    expect(await within(dialog).findByText('The book of this entry is not open here.')).toBeInTheDocument();
  });

  it('removes at once and restores the entry with its note and origin on undo', async () => {
    const { user, sent } = setUp({
      character: { additions: [addition(eel, { note: 'From the eels', isFromGameMaster: false })] },
    });

    await user.click(await screen.findByRole('button', { name: 'Remove Eel murmur' }));
    expect(await screen.findByText('Nothing added yet.')).toBeInTheDocument();
    await clickOutsideAct(await screen.findByRole('button', { name: 'Undo' }));

    expect(await screen.findByRole('button', { name: 'Remove Eel murmur' })).toBeInTheDocument();
    expect(await addedSection()).toHaveTextContent('Added by the owner · From the eels');
    expect(sent.at(-1)).toEqual({ name: 'restore', input: { id: 'character-1', entryId: eel } });
  });

  it('lets the player add only the kinds that are open to the owner', async () => {
    const { user, sent } = setUp({ character: { viewerAdditionAccess: 'OWN_ENTRIES' } });

    await user.click(await screen.findByRole('button', { name: 'Add entry' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add entry' });
    await user.click(await within(dialog).findByRole('radio', { name: 'Otter charm' }));
    expect(within(dialog).queryByRole('radio', { name: 'Eel murmur' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('combobox', { name: 'Kind' })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent).toEqual([
      { name: 'add', input: { id: 'character-1', kindId: 'keepsake', entryId: otter, note: null } },
    ]);
  });

  it('offers the game master every kind', async () => {
    const { user } = setUp();

    await user.click(await screen.findByRole('button', { name: 'Add entry' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add entry' });
    await user.click(within(dialog).getByRole('combobox', { name: 'Kind' }));

    expect(await screen.findByRole('option', { name: 'Tongue' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Keepsake' })).toBeInTheDocument();
  });

  it('lets the player remove what the owner added and nothing of the game master', async () => {
    const additions = [addition(eel), addition(otter, { role: null, isFromGameMaster: false })];
    const { user, sent } = setUp({ character: { additions, viewerAdditionAccess: 'OWN_ENTRIES' } });

    const added = await addedSection();
    expect(await within(added).findByRole('button', { name: 'Remove Otter charm' })).toBeInTheDocument();
    expect(within(added).queryByRole('button', { name: 'Remove Eel murmur' })).not.toBeInTheDocument();
    expect(added).toHaveTextContent('From the game master');
    expect(added).toHaveTextContent('Added by the owner');

    await user.click(within(added).getByRole('button', { name: 'Remove Otter charm' }));

    await waitFor(() => expect(sent).toEqual([{ name: 'remove', input: { id: 'character-1', entryId: otter } }]));
  });

  it('shows a viewer without the right the entries and no buttons', async () => {
    setUp({ character: { additions: [addition(eel)], viewerAdditionAccess: 'NONE' } });

    expect(await within(await addedSection()).findByText('Eel murmur')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add entry' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove Eel murmur' })).not.toBeInTheDocument();
  });

  it('shows nothing to a viewer without the right and without entries', async () => {
    setUp({ character: { viewerAdditionAccess: 'NONE' } });

    await sheetSection('Tongues');
    expect(screen.queryByRole('region', { name: 'Added entries' })).not.toBeInTheDocument();
  });

  it('opens the dialog from the command bar', async () => {
    const { user } = setUp();
    await screen.findByRole('button', { name: 'Add entry' });

    await user.keyboard('{Control>}p{/Control}');
    await user.keyboard('Add entry');
    await user.click(await screen.findByRole('option', { name: /Add entry/ }));

    expect(await screen.findByRole('dialog', { name: 'Add entry' })).toBeInTheDocument();
  });

  it('has no command for a viewer without the right', async () => {
    const { user } = setUp({ character: { viewerAdditionAccess: 'NONE' } });
    await sheetSection('Tongues');

    await user.keyboard('{Control>}p{/Control}');
    const bar = await screen.findByRole('dialog', { name: 'Command bar' });
    await user.keyboard('Change choices');
    expect(await within(bar).findByRole('option', { name: /Change choices/ })).toBeInTheDocument();
    await user.clear(within(bar).getByRole('combobox'));
    await user.keyboard('Add entry');

    expect(within(bar).queryByRole('option', { name: /Add entry/ })).not.toBeInTheDocument();
  });

  it('shows the origin in the side panel', async () => {
    setUp({
      path: '/',
      routes: [
        {
          path: '/',
          element: (
            <TooltipProvider>
              <SideToolsProvider tools={[]}>
                <CharacterPeek id="character-1" campaignId="campaign-1" />
              </SideToolsProvider>
            </TooltipProvider>
          ),
        },
      ],
      character: { additions: [addition(eel, { note: 'From the eels' })] },
    });

    const tongues = await sheetSection('Tongues');
    expect(tongues).toHaveTextContent('From the game master');
    expect(tongues).toHaveTextContent('From the eels');
  });

  it('speaks German', async () => {
    setUp({ locale: Locale.German, character: { additions: [addition(eel)] } });

    const added = await screen.findByRole('region', { name: 'Zusätzliche Einträge' });
    expect(added).toHaveTextContent('Von der Spielleitung');
    expect(within(added).getByRole('button', { name: 'Eintrag hinzufügen' })).toBeInTheDocument();
    await expectNoAxeViolations(document.body);
  });
});

const ebb = 'reed-ferry:tune:ebb-hum';
const netter: CharacterDraft = { ...hero, choices: {}, entries: [{ id: 'reed-ferry:crew:net' }] };
const withTuneSheet = (shells: number) => ({
  state: JSON.stringify(netter),
  play: JSON.stringify({
    values: { shells },
    inventory: { sheet: { entry: 'reed-ferry:gear:tune-sheet', quantity: 1, holds: ebb } },
  }),
});

async function openTunes(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: 'Add entry' }));
  const dialog = await screen.findByRole('dialog', { name: 'Add entry' });
  await user.click(within(dialog).getByRole('combobox', { name: 'Kind' }));
  await user.click(await screen.findByRole('option', { name: 'Tune' }));
  return dialog;
}

describe('Added entries on terms of the rule system', () => {
  it('hides a kind that the rule system does not offer to the character', async () => {
    const { user } = setUp();

    await user.click(await screen.findByRole('button', { name: 'Add entry' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add entry' });
    await user.click(within(dialog).getByRole('combobox', { name: 'Kind' }));

    expect(await screen.findByRole('option', { name: 'Keepsake' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Tune' })).not.toBeInTheDocument();
  });

  it('shows a locked entry with its reason and cannot choose it', async () => {
    const { user } = setUp({ character: withTuneSheet(20) });

    const dialog = await openTunes(user);

    const locked = await within(dialog).findByRole('radio', { name: /^Mist reel/ });
    expect(locked).toBeDisabled();
    expect(within(dialog).getByText('Needs level 2.')).toBeInTheDocument();
    expect(within(dialog).getByRole('radio', { name: 'Ebb hum' })).toBeEnabled();
    await expectNoAxeViolations(document.body);
  });

  it('shows the terms of a way and sends the way with the roll total', async () => {
    const { user, sent } = setUp({ character: withTuneSheet(20) });
    const dialog = await openTunes(user);

    await user.click(await within(dialog).findByRole('radio', { name: 'Ebb hum' }));
    const terms = within(dialog).getByRole('group', { name: 'Terms' });
    expect(within(terms).getByRole('radio', { name: 'From a tune sheet' })).toBeChecked();
    expect(terms).toHaveTextContent('Cost4 sh');
    expect(terms).toHaveTextContent('Time1 day');
    expect(terms).toHaveTextContent('Uses upTune sheet with Ebb hum');
    expect(terms).toHaveTextContent('RollReach check, at least 10');
    expect(terms).toHaveTextContent('If the roll failsNot added, Tune sheet is lost');
    expect(within(dialog).getByRole('button', { name: 'Add' })).toBeDisabled();

    await user.type(within(terms).getByRole('spinbutton', { name: /Roll total/ }), '12');
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(sent).toEqual([
      {
        name: 'add',
        input: {
          id: 'character-1',
          kindId: 'tune',
          entryId: ebb,
          note: null,
          way: 'sheet',
          rollTotal: 12,
          locale: 'en',
        },
      },
    ]);
  });

  it('says what the purse is short of and does not let the player confirm', async () => {
    const { user } = setUp({ character: withTuneSheet(10) });
    const dialog = await openTunes(user);

    await user.click(await within(dialog).findByRole('radio', { name: 'Ebb hum' }));
    await user.click(within(dialog).getByRole('radio', { name: 'From a river elder' }));

    const terms = within(dialog).getByRole('group', { name: 'Terms' });
    expect(terms).toHaveTextContent('5 sh are missing');
    expect(terms).toHaveTextContent('Cost15 sh');
    expect(within(terms).queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add' })).toBeDisabled();
  });

  it('closes and says what a failed roll cost', async () => {
    const { user } = setUp({ character: withTuneSheet(20), isAdded: false });
    const dialog = await openTunes(user);

    await user.click(await within(dialog).findByRole('radio', { name: 'Ebb hum' }));
    await user.type(within(dialog).getByRole('spinbutton', { name: /Roll total/ }), '3');
    await user.click(within(dialog).getByRole('button', { name: 'Add' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText('The roll failed')).toBeInTheDocument();
    expect(screen.getByText('Ebb hum was not added. Lost: Tune sheet.')).toBeInTheDocument();
  });

  it('speaks German', async () => {
    const { user } = setUp({ character: withTuneSheet(20), locale: Locale.German });

    await user.click(await screen.findByRole('button', { name: 'Eintrag hinzufügen' }));
    const dialog = await screen.findByRole('dialog', { name: 'Eintrag hinzufügen' });
    await user.click(within(dialog).getByRole('combobox', { name: 'Art' }));
    await user.click(await screen.findByRole('option', { name: 'Weise' }));
    await user.click(await within(dialog).findByRole('radio', { name: 'Ebbsummen' }));

    const terms = within(dialog).getByRole('group', { name: 'Bedingungen' });
    expect(terms).toHaveTextContent('Von einem Notenblatt');
    expect(terms).toHaveTextContent('Verbraucht');
    expect(within(dialog).getByText('Braucht Stufe 2.')).toBeInTheDocument();
  });
});

describe('Entries that items hold', () => {
  const playPatches = (calls: { name: string; input: Record<string, unknown> }[]) =>
    calls.filter(({ name }) => name === 'changeCharacterPlay').map(({ input }) => JSON.parse(input.patch as string));

  it('shows what an item holds and lets the player pick another', async () => {
    const { user, calls } = setUp({ character: withTuneSheet(20) });

    const hold = await sheetSection('Hold');
    const picker = await within(hold).findByRole('button', { name: 'Tune of Tune sheet' });
    await waitFor(() => expect(picker).toHaveTextContent('Ebb hum'));
    await user.click(picker);
    await user.click(await screen.findByRole('option', { name: 'Mist reel' }));

    await waitFor(() =>
      expect(playPatches(calls)).toEqual([{ inventory: { sheet: { holds: 'reed-ferry:tune:mist-reel' } } }]),
    );
  });

  it('clears what an item holds and brings it back on undo', async () => {
    const { user, calls } = setUp({ character: withTuneSheet(20) });

    const hold = await sheetSection('Hold');
    await user.click(await within(hold).findByRole('button', { name: 'Clear Tune of Tune sheet' }));
    await waitFor(() =>
      expect(within(hold).getByRole('button', { name: 'Tune of Tune sheet' })).toHaveTextContent('Holds nothing'),
    );
    const toast = (await screen.findByText('Tune sheet no longer holds Ebb hum')).closest('li')!;
    await user.click(within(toast).getByRole('button', { name: /Undo/ }));

    await waitFor(() =>
      expect(playPatches(calls)).toEqual([
        { inventory: { sheet: { holds: null } } },
        { inventory: { sheet: { holds: ebb } } },
      ]),
    );
  });

  it('shows a viewer without the right what an item holds', async () => {
    setUp({ character: { ...withTuneSheet(20), viewerCanEdit: false } });

    expect(await sheetSection('Hold')).toHaveTextContent('Tune: Ebb hum');
  });
});

const kept = JSON.stringify({ choices: { [tonguesKey]: { entries: [heron] } }, entries: ['reed-ferry:crew:pole'] });

function inWorkflow(stepId: string, overrides: Partial<CharacterFixture> = {}) {
  const state: CharacterDraft = { ...hero, choices: { [tonguesKey]: { entries: [heron] } } };
  return setUp({
    path: `${path}/workflow`,
    character: {
      state: JSON.stringify(state),
      draft: workflowDraftFixture({ workflowId: 'change', stepId, state: JSON.stringify(state), kept }),
      ...overrides,
    },
  });
}

describe('Rule options and additions in a workflow', () => {
  it('keeps a rare choice selectable and locks another one while the option is off', async () => {
    const { user } = inWorkflow('tongues');

    const chosen = await screen.findByRole('checkbox', { name: 'Heron call' });
    expect(chosen).toBeChecked();
    await user.click(screen.getByRole('button', { name: /^Not available/ }));
    expect(screen.getByRole('checkbox', { name: 'Eel murmur' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByText('This step is not complete yet')).not.toBeInTheDocument();

    await user.click(chosen);
    expect(screen.getByRole('checkbox', { name: 'Heron call' })).not.toHaveAttribute('aria-disabled');
    await user.click(screen.getByRole('checkbox', { name: 'Heron call' }));
    expect(screen.getByRole('checkbox', { name: 'Heron call' })).toBeChecked();
  });

  it('opens the rare choices while the option of the campaign is on', async () => {
    inWorkflow('tongues', { ruleOptions: [{ optionId: 'rare-tongues', isEnabled: true }] });

    expect(await screen.findByRole('checkbox', { name: 'Eel murmur' })).not.toHaveAttribute('aria-disabled');
    expect(screen.getByRole('group', { name: 'River lore' })).toBeInTheDocument();
  });

  it('locks an added entry as already yours and does not save it in the draft', async () => {
    const { user, calls } = inWorkflow('tongues', { additions: [addition(eel)] });

    const tongues = await screen.findByRole('group', { name: 'Tongues' });
    await waitFor(() => expect(tongues).toHaveTextContent('from the game master'));
    const added = within(tongues).getByRole('checkbox', { name: 'Eel murmur' });
    expect(added).toHaveAttribute('aria-disabled', 'true');
    expect(added).toHaveAccessibleDescription(/You already have this from the game master/);

    await user.click(within(tongues).getByRole('checkbox', { name: 'Reed signs' }));

    await waitFor(() => expect(calls.some(({ name }) => name === 'saveCharacterDraft')).toBe(true), {
      timeout: autosaveDelay * 4,
    });
    const saved = calls.find(({ name }) => name === 'saveCharacterDraft')!.input.state!;
    expect(JSON.parse(saved)).not.toHaveProperty('additions');
  });
});
