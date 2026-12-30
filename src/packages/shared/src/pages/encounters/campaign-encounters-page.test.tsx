import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { Locale } from '../../i18n/locale';
import {
  articleFixture,
  campaignFixture,
  combatantFixture,
  createFixtureApi,
  encounterCharacterFixture,
  encounterFixture,
  encounterRatingFixture,
  encounterSceneFixture,
  sessionFixture,
  statblockFixture,
} from '../../test/api-fixtures';
import { clickOutsideAct } from '../../test/click-outside-act';
import { caveToad, entryFixture } from '../../test/compendium-fixtures';
import { createEncounterMutations } from '../../test/encounter-api';
import { renderApp } from '../../test/render-app';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';

const list = '/campaigns/campaign-1/encounters';
const page = `${list}/encounter-1`;

function openEncounters(
  encounters: ReturnType<typeof encounterFixture>[],
  {
    path = page,
    locale,
    campaign: overrides = {},
    packFailures = 0,
  }: { path?: string; locale?: Locale; campaign?: object; packFailures?: number } = {},
) {
  const campaign = campaignFixture({
    rulePlugin: rulePluginFixture(testBundle('dnd-2024')),
    statblocks: [statblockFixture()],
    sessions: [sessionFixture()],
    encounters,
    ...overrides,
  });
  const api = createEncounterMutations(campaign, { 'scene-1': 'The gate', 'scene-2': 'The vault' });
  const failures = { left: packFailures };
  const app = renderApp({
    path,
    locale,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      campaigns: [campaign],
      compendium: [caveToad, toadIdol],
      articles: [
        articleFixture({ id: 'scene-1', name: 'The gate', category: 'SCENE', isCampaignArticle: true }),
        articleFixture({ id: 'scene-2', name: 'The vault', category: 'SCENE', isCampaignArticle: true }),
        articleFixture({ id: 'person-1', name: 'Captain Vex', category: 'PERSON', isCampaignArticle: true }),
      ],
      onMutation: api.onMutation,
      onQuery: (name) => {
        if (name === 'usePluginSourceQuery' && failures.left-- > 0) {
          throw new Error('offline');
        }
        return { newEncounterParty: party() };
      },
    }),
  });

  return { ...app, ...api, user: userEvent.setup() };
}

const inputsOf = (calls: { name: string; input: unknown }[], name: string) =>
  calls.filter((call) => call.name === name).map(({ input }) => input);

const party = () => [
  encounterCharacterFixture(),
  encounterCharacterFixture({ characterId: 'character-2', name: 'Bram', level: 4 }),
  encounterCharacterFixture({ characterId: 'character-3', name: 'Cleo', status: 'RETIRED', takesPart: false }),
];

async function addCombatant(user: ReturnType<typeof userEvent.setup>, name: RegExp) {
  const toggle = await screen.findByRole('button', { name: 'Add opponents and allies' });
  if (toggle.getAttribute('aria-expanded') === 'false') {
    await user.click(toggle);
  }
  await user.click(await screen.findByRole('option', { name }));
}

const toadIdol = entryFixture({
  id: 'dnd-2024:item:toad-idol',
  type: 'item',
  name: 'Toad Idol',
  data: null,
  rarity: { __typename: 'EntryRarity', level: 5, name: 'Legendary' },
});

describe('CampaignEncountersPage', () => {
  it('lists the encounters with their difficulty', async () => {
    const { container } = openEncounters(
      [
        encounterFixture({ id: 'encounter-10', title: 'Encounter 10', rating: encounterRatingFixture('extreme', 900) }),
        encounterFixture({ id: 'encounter-2', title: 'Encounter 2', rating: encounterRatingFixture('deadly', 1200) }),
        encounterFixture({ title: 'Encounter 1' }),
      ],
      { path: list },
    );

    const items = await screen.findByRole('list', { name: 'Encounters' });
    expect(
      within(items)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Encounter 1Moderate · 250 XP', 'Encounter 2deadly · 1,200 XP', 'Encounter 10Above High · 900 XP']);
    const modes = screen.getByRole('navigation', { name: 'Campaign modes' });
    expect(within(modes).getByRole('link', { name: 'Plan' })).toHaveAttribute('aria-current', 'true');
    const planning = await screen.findByRole('navigation', { name: 'Planning' });
    expect(within(planning).getByRole('link', { name: 'Encounters' })).toHaveAttribute('aria-current', 'page');
    await expectNoAxeViolations(container);
  });

  it('explains the rating in a tooltip that opens with the keyboard', async () => {
    openEncounters([encounterFixture()], { path: list });

    (await screen.findByRole('link', { name: /Ambush at the docks/ })).focus();

    expect(await screen.findByRole('tooltip')).toHaveTextContent('Difficulty Moderate, 250 XP');
  });

  it('creates an encounter with its opponents and characters from the form', async () => {
    const { user, calls, router, container } = openEncounters([], { path: list });

    expect(await screen.findByText('No encounters yet')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'New encounter' }));
    const form = await screen.findByRole('form', { name: 'New encounter' });
    const title = within(form).getByRole('textbox', { name: /^Title/ });
    expect(title).toHaveValue('Encounter 1');
    await user.clear(title);
    await user.type(title, 'Toad pond');
    await addCombatant(user, /Cave Toad/);
    await user.click(within(form).getByRole('button', { name: 'Bram · Level 4' }));
    expect(calls).toEqual([]);
    await expectNoAxeViolations(container);

    const create = within(form).getByRole('button', { name: 'Create' });
    fireEvent.click(create);
    fireEvent.click(create);

    expect(await screen.findByRole('heading', { level: 2, name: 'Toad pond' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(page);
    expect(calls).toMatchObject([
      {
        name: 'createEncounter',
        input: {
          campaignId: 'campaign-1',
          title: 'Toad pond',
          sceneIds: [],
          sessionId: null,
          combatants: [{ id: null, side: 'ENEMY', quantity: 1 }],
          participantIds: ['character-1'],
        },
      },
    ]);
  });

  it('builds an encounter from a monster, an own stat block and an NPC', async () => {
    const { container, user, calls } = openEncounters([encounterFixture()]);

    await addCombatant(user, /Cave Toad/);
    await addCombatant(user, /Harbour Guard/);
    await addCombatant(user, /Captain Vex/);
    expect(screen.getByText('Added Captain Vex.')).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Captain Vex/ })).not.toBeInTheDocument();

    const rows = await screen.findByRole('list', { name: 'Opponents and allies' });
    const vex = within(rows).getByRole('listitem', { name: 'Captain Vex' });
    expect(within(vex).getByRole('radio', { name: 'Ally' })).toBeChecked();
    expect(within(vex).queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(within(rows).getByRole('link', { name: 'Harbour Guard' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/statblocks/statblock-1',
    );

    const toad = within(rows).getByRole('listitem', { name: 'Cave Toad' });
    await user.click(within(toad).getByRole('button', { name: 'One more' }));
    await user.click(within(toad).getByRole('button', { name: 'One more' }));
    const difficulty = screen.getByRole('region', { name: 'Difficulty' });
    expect(await within(difficulty).findByText('High · 400 XP')).toBeInTheDocument();

    expect(inputsOf(calls, 'changeEncounterCombatants').at(-1)).toMatchObject({
      id: 'encounter-1',
      combatants: [
        { entryId: caveToad.id, statblockId: null, npcId: null, side: 'ENEMY', quantity: 3 },
        { entryId: null, statblockId: 'statblock-1', npcId: null, side: 'ENEMY', quantity: 1 },
        { entryId: null, statblockId: null, npcId: 'person-1', side: 'ALLY', quantity: 1 },
      ],
    });
    await expectNoAxeViolations(container);
  });

  it('keeps the encounter when the rules fail to load and tries again', async () => {
    const silence = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { user, container } = openEncounters([encounterFixture({ combatants: [combatantFixture()] })], {
      packFailures: 1,
    });

    expect(await screen.findByText('The rule system could not be loaded')).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Opponents and allies' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('button', { name: 'Add opponents and allies' })).toBeInTheDocument();
    silence.mockRestore();
  });

  it('changes the side of a combatant', async () => {
    const { user, calls } = openEncounters([encounterFixture({ combatants: [combatantFixture()] })]);

    await user.click(await screen.findByRole('radio', { name: 'Ally' }));

    await waitFor(() =>
      expect(inputsOf(calls, 'changeEncounterCombatants')).toMatchObject([
        { combatants: [{ id: 'combatant-1', side: 'ALLY' }] },
      ]),
    );
    const difficulty = screen.getByRole('region', { name: 'Difficulty' });
    expect(await within(difficulty).findByText('No XP yet')).toBeInTheDocument();
  });

  it('removes a combatant at once and brings it back to its place', async () => {
    const { user } = openEncounters([
      encounterFixture({
        combatants: [combatantFixture(), combatantFixture({ id: 'combatant-2', name: 'Cave Toad', statblockId: 's2' })],
      }),
    ]);

    await screen.findByRole('button', { name: 'Add opponents and allies' });
    await user.click(screen.getByRole('button', { name: 'Remove Harbour Guard' }));
    expect(await screen.findByText('Removed Harbour Guard')).toBeInTheDocument();
    expect(screen.queryByRole('listitem', { name: 'Harbour Guard' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add opponents and allies' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: /Undo/ }));
    const rows = screen.getByRole('list', { name: 'Opponents and allies' });
    await waitFor(() =>
      expect([...rows.children].map((row) => row.getAttribute('aria-label'))).toEqual(['Harbour Guard', 'Cave Toad']),
    );
  });

  it('does not bring back an NPC that was added again', async () => {
    const { user, calls } = openEncounters([
      encounterFixture({
        combatants: [combatantFixture({ name: 'Captain Vex', statblockId: null, npcId: 'person-1', side: 'ENEMY' })],
      }),
    ]);

    await user.click(await screen.findByRole('button', { name: 'Remove Captain Vex' }));
    await addCombatant(user, /Captain Vex/);
    await waitFor(() => expect(inputsOf(calls, 'changeEncounterCombatants')).toHaveLength(2));
    await user.click(screen.getByRole('button', { name: /Undo/ }));

    await waitFor(() => expect(inputsOf(calls, 'changeEncounterCombatants')).toHaveLength(3));
    expect(inputsOf(calls, 'changeEncounterCombatants').at(-1)).toMatchObject({
      combatants: [{ npcId: 'person-1', side: 'ALLY' }],
    });
    expect(screen.getAllByRole('listitem', { name: 'Captain Vex' })).toHaveLength(1);
  });

  it('gives a combatant loot from the compendium and as a text with dice', async () => {
    const { user, calls } = openEncounters([encounterFixture({ combatants: [combatantFixture()] })]);

    await user.click(await screen.findByRole('button', { name: 'Loot: Harbour Guard' }));
    const popover = await screen.findByRole('dialog', { name: 'Loot of Harbour Guard' });
    const search = within(popover).getByRole('combobox', { name: 'Add loot' });
    expect(search).toHaveFocus();
    await user.type(search, 'toad');
    await user.click(await within(popover).findByRole('option', { name: /Toad Idol Legendary/ }));
    expect(within(within(popover).getByRole('list', { name: 'Loot' })).getByText('Legendary')).toBeInTheDocument();
    await user.type(search, '2d6 gold');
    await user.click(within(popover).getByRole('option', { name: /Add «2d6 gold» as free text/ }));
    expect(within(popover).getByText('2d6, average 7')).toBeInTheDocument();
    await expectNoAxeViolations(popover);

    await waitFor(() =>
      expect(inputsOf(calls, 'changeEncounterCombatants').at(-1)).toMatchObject({
        combatants: [
          {
            loot: [
              { entryId: toadIdol.id, text: null, carriers: 0 },
              { entryId: null, text: '2d6 gold', carriers: 0 },
            ],
          },
        ],
      }),
    );
    await user.keyboard('{Escape}');
    expect(await screen.findByRole('button', { name: 'Loot (2): Harbour Guard' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Loot: Toad Idol, 2d6 gold: Harbour Guard' }));
    const loot = screen.getByRole('list', { name: 'Loot' });
    expect(within(loot).getByRole('link', { name: 'Toad Idol' })).toBeInTheDocument();
    expect(within(loot).getByRole('button', { name: 'Roll 2d6 gold: 2d6' })).toBeInTheDocument();
  });

  it('links loot typed as free text to the item it names, with its amount', async () => {
    const compendiumLinkTargets = [
      {
        __typename: 'CompendiumLinkTarget',
        entryId: toadIdol.id,
        replacedIds: [],
        type: 'item',
        name: 'Toad Idol',
        texts: [{ __typename: 'CompendiumLinkText', language: 'de', name: 'Krötenidol', wordForms: [], listForms: [] }],
      },
    ];
    const { user, calls } = openEncounters([encounterFixture({ combatants: [combatantFixture()] })], {
      campaign: { compendiumLinkTargets },
    });

    await user.click(await screen.findByRole('button', { name: 'Loot: Harbour Guard' }));
    const popover = within(await screen.findByRole('dialog', { name: 'Loot of Harbour Guard' }));
    await user.type(popover.getByRole('combobox', { name: 'Add loot' }), '3x Krötenidol');
    await user.click(await popover.findByRole('option', { name: /Add «3x Krötenidol» as 3 × Toad Idol Legendary/ }));

    await waitFor(() =>
      expect(inputsOf(calls, 'changeEncounterCombatants').at(-1)).toMatchObject({
        combatants: [{ loot: [{ entryId: toadIdol.id, text: null, count: 3, carriers: 0 }] }],
      }),
    );
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Loot: 3 × Toad Idol: Harbour Guard' }));
    const loot = screen.getByRole('list', { name: 'Loot' });
    expect(within(loot).getByRole('listitem')).toHaveTextContent('3 × Toad Idol');
    expect(within(loot).getByRole('link', { name: 'Toad Idol' })).toBeInTheDocument();
  });

  it('says that only some of a row have an item, and that each has it again', async () => {
    const loot = [
      { __typename: 'LootItem', entryId: null, text: 'Silver key', carriers: null },
      { __typename: 'LootItem', entryId: null, text: 'Worn boots', carriers: 9 },
    ];
    const { user, calls } = openEncounters([
      encounterFixture({ combatants: [combatantFixture({ quantity: 4, loot })] }),
    ]);
    const carriers = () =>
      (inputsOf(calls, 'changeEncounterCombatants').at(-1) as { combatants: { loot: object[] }[] } | undefined)
        ?.combatants[0]!.loot;
    const listed = () => within(screen.getByRole('list', { name: 'Loot' })).getAllByRole('listitem');

    await user.click(await screen.findByRole('button', { name: 'Loot (2): Harbour Guard' }));
    const popover = within(await screen.findByRole('dialog', { name: 'Loot of Harbour Guard' }));
    expect(popover.getByRole('spinbutton', { name: 'How many have Worn boots' })).toHaveAttribute('aria-valuenow', '4');
    const choice = within(popover.getByRole('radiogroup', { name: 'Who has Silver key' }));
    expect(choice.getByRole('radio', { name: 'Each' })).toBeChecked();

    await user.click(choice.getByRole('radio', { name: 'Only some' }));
    await user.click(
      within(popover.getByRole('listitem', { name: 'Silver key' })).getByRole('button', { name: 'One more' }),
    );
    expect(popover.getByRole('spinbutton', { name: 'How many have Silver key' })).toHaveAttribute('aria-valuenow', '2');
    await waitFor(() =>
      expect(carriers()).toEqual([
        { entryId: null, text: 'Silver key', count: 1, carriers: 2 },
        { entryId: null, text: 'Worn boots', count: 1, carriers: 9 },
      ]),
    );
    await expectNoAxeViolations(screen.getByRole('dialog', { name: 'Loot of Harbour Guard' }));

    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Loot: Silver key, Worn boots: Harbour Guard' }));
    expect(listed().map((item) => item.textContent)).toEqual(['Silver key2 of 4', 'Worn boots4 of 4']);

    await user.click(screen.getByRole('button', { name: 'Loot (2): Harbour Guard' }));
    await user.click(
      within(await screen.findByRole('radiogroup', { name: 'Who has Silver key' })).getByRole('radio', {
        name: 'Each',
      }),
    );
    await waitFor(() => expect(carriers()![0]).toEqual({ entryId: null, text: 'Silver key', count: 1, carriers: 0 }));
    expect(screen.queryByRole('spinbutton', { name: 'How many have Silver key' })).not.toBeInTheDocument();
  });

  it('asks nothing about who has the loot of a single opponent', async () => {
    const loot = [{ __typename: 'LootItem', entryId: null, text: 'Silver key', carriers: null }];
    const { user } = openEncounters([encounterFixture({ combatants: [combatantFixture({ loot })] })]);

    await user.click(await screen.findByRole('button', { name: 'Loot (1): Harbour Guard' }));
    await screen.findByRole('dialog', { name: 'Loot of Harbour Guard' });

    expect(screen.queryByRole('radiogroup', { name: 'Who has Silver key' })).not.toBeInTheDocument();
  });

  it('shows the names of saved loot', async () => {
    const { user } = openEncounters([
      encounterFixture({
        combatants: [
          combatantFixture({ loot: [{ __typename: 'LootItem', entryId: toadIdol.id, text: null, carriers: null }] }),
        ],
      }),
    ]);

    await user.click(await screen.findByRole('button', { name: 'Loot: Toad Idol: Harbour Guard' }));
    expect(screen.getByRole('link', { name: 'Toad Idol' })).toBeInTheDocument();
    expect(screen.getByText('Legendary')).toBeInTheDocument();
  });

  it('folds the loot into one line, opens it with the keyboard and keeps what was rolled', async () => {
    const loot = [{ __typename: 'LootItem', entryId: null, text: '2d6 gold', carriers: null }];
    const { user, container } = openEncounters([encounterFixture({ combatants: [combatantFixture({ loot })] })]);

    const line = await screen.findByRole('button', { name: 'Loot: 2d6 gold: Harbour Guard' });
    expect(line).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('list', { name: 'Loot' })).not.toBeInTheDocument();

    line.focus();
    await user.keyboard('{Enter}');
    expect(line).toHaveAttribute('aria-expanded', 'true');
    await user.click(screen.getByRole('button', { name: 'Roll 2d6 gold: 2d6' }));
    const rolled = screen.getByText('2d6 gold: rolled').parentElement!.textContent;
    await expectNoAxeViolations(container);

    line.focus();
    await user.keyboard('{Enter}');
    expect(screen.queryByRole('list', { name: 'Loot' })).not.toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(screen.getByText('2d6 gold: rolled').parentElement).toHaveTextContent(rolled!, {
      normalizeWhitespace: false,
    });
  });

  it('orders the sections from the difficulty to the links and explains the rating behind a hint', async () => {
    const { user } = openEncounters([encounterFixture()]);

    const encounter = within(await screen.findByRole('article', { name: 'Ambush at the docks' }));
    expect(encounter.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'Difficulty',
      'Characters taking part',
      'Opponents and allies',
      'Scenes and session',
    ]);
    const hint = encounter.getByRole('button', { name: /^How the difficulty is rated: The XP of all enemies/ });
    hint.focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('dialog', { name: 'How the difficulty is rated' })).toBeInTheDocument();
  });

  it('takes every active character until some are chosen', async () => {
    const { user, calls } = openEncounters([encounterFixture({ party: party() })]);

    const characters = await screen.findByRole('toolbar', { name: 'Characters taking part' });
    const chip = (name: string) => within(characters).getByRole('button', { name });
    expect(chip('Mira · Level 3')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Cleo · Level 3 · Retired')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText(/Every active character takes part/)).toBeInTheDocument();

    await user.click(chip('Bram · Level 4'));
    expect(await screen.findByText('Only the chosen characters take part.')).toBeInTheDocument();
    expect(chip('Bram · Level 4')).toHaveAttribute('aria-pressed', 'false');

    await user.click(screen.getByRole('button', { name: 'Whole party' }));
    await waitFor(() => expect(chip('Bram · Level 4')).toHaveAttribute('aria-pressed', 'true'));
    expect(inputsOf(calls, 'changeEncounterParticipants')).toEqual([
      { id: 'encounter-1', participantIds: ['character-1'] },
      { id: 'encounter-1', participantIds: null },
    ]);
  });

  it('says why an encounter has no rating', async () => {
    const rating = {
      ...encounterRatingFixture(),
      issue: 'OPPONENT_NOT_AVAILABLE',
      opponents: ['Cave Toad', 'Harbour Guard'],
      difficulty: null,
    };
    openEncounters([encounterFixture({ rating })]);

    const difficulty = await screen.findByRole('region', { name: 'Difficulty' });
    expect(difficulty).toHaveTextContent('Not available any more, or in a locked book: Cave Toad and Harbour Guard.');
    expect(screen.getByRole('link', { name: /Ambush at the docks/ })).toHaveTextContent('Not rated');
  });

  const sceneList = () => screen.findByRole('list', { name: 'Scenes' });
  const scenesOfList = async () =>
    within(await sceneList())
      .getAllByRole('link')
      .map(({ textContent }) => textContent);

  it('attaches the encounter to several scenes and a session', async () => {
    const { user, calls, container } = openEncounters([encounterFixture()]);

    await user.click(await screen.findByRole('button', { name: 'Add a scene' }));
    await user.click(await screen.findByRole('option', { name: 'The gate' }));
    expect(within(await sceneList()).getByRole('link', { name: 'The gate' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/articles/scene-1',
    );
    await user.click(screen.getByRole('button', { name: 'Add a scene' }));
    expect(screen.queryByRole('option', { name: 'The gate' })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('option', { name: 'The vault' }));
    await waitFor(async () => expect(await scenesOfList()).toEqual(['The gate', 'The vault']));
    await user.click(screen.getByRole('button', { name: 'Session' }));
    await user.click(await screen.findByRole('option', { name: 'Session 1' }));
    expect(await screen.findByRole('link', { name: 'Open Session 1' })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    expect(inputsOf(calls, 'setEncounterScene')).toEqual([
      { id: 'encounter-1', sceneId: 'scene-1', isAssigned: true },
      { id: 'encounter-1', sceneId: 'scene-2', isAssigned: true },
    ]);
  });

  it('removes a scene at once, keeps the focus on the next one and brings it back with undo', async () => {
    const scenes = [encounterSceneFixture('scene-1', 'The gate'), encounterSceneFixture('scene-2', 'The vault')];
    const { user, calls } = openEncounters([encounterFixture({ scenes })]);

    await user.click(await screen.findByRole('button', { name: 'Remove the scene The gate' }));

    expect(await screen.findByText('Removed the scene The gate')).toBeInTheDocument();
    await waitFor(async () => expect(await scenesOfList()).toEqual(['The vault']));
    await waitFor(async () => expect(within(await sceneList()).getByRole('listitem')).toHaveFocus());
    await user.click(screen.getByRole('button', { name: /Undo/ }));
    await waitFor(async () => expect(await scenesOfList()).toEqual(['The vault', 'The gate']));
    expect(inputsOf(calls, 'setEncounterScene')).toEqual([
      { id: 'encounter-1', sceneId: 'scene-1', isAssigned: false },
      { id: 'encounter-1', sceneId: 'scene-1', isAssigned: true },
    ]);
  });

  it('says when a scene could not be added', async () => {
    const { user, failures } = openEncounters([encounterFixture()]);
    failures.set('setEncounterScene', 'This scene does not exist any more.');

    await user.click(await screen.findByRole('button', { name: 'Add a scene' }));
    await user.click(await screen.findByRole('option', { name: 'The gate' }));

    expect(await screen.findByText('This scene does not exist any more.')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Scenes' })).not.toBeInTheDocument();
  });

  it('lists an encounter of two scenes under each and finds it by either', async () => {
    const scenes = [encounterSceneFixture('scene-1', 'The gate'), encounterSceneFixture('scene-2', 'The vault')];
    const { user } = openEncounters([encounterFixture({ scenes })], { path: `${list}?group=scene` });

    for (const name of ['The gate', 'The vault']) {
      const group = await screen.findByRole('list', { name });
      expect(within(group).getByRole('link', { name: /^Ambush at the docks/ })).toBeInTheDocument();
      expect(within(group).getByRole('link', { name: `Scene: ${name}` })).toBeInTheDocument();
    }
    await user.click(screen.getByRole('button', { name: 'Filter by scene: All scenes' }));
    await user.click(await screen.findByRole('option', { name: 'The vault' }));
    expect(screen.getAllByRole('link', { name: /^Ambush at the docks/ })).not.toHaveLength(0);
  });

  it('deletes at once and restores on undo', async () => {
    const { user, router } = openEncounters([encounterFixture()]);

    await user.click(await screen.findByRole('button', { name: 'Delete Ambush at the docks' }));
    expect(await screen.findByText('Deleted Ambush at the docks')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(list);
    expect(await screen.findByText('No encounters yet')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Undo/ }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Ambush at the docks' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(page);
  });

  it('keeps what was saved when a change fails', async () => {
    const { user, failures } = openEncounters([encounterFixture({ combatants: [combatantFixture()] })]);
    failures.set('changeEncounterCombatants', 'The stat block does not exist in this campaign.');

    await user.click(await screen.findByRole('radio', { name: 'Ally' }));

    expect(await screen.findByText('The stat block does not exist in this campaign.')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Enemy' })).toBeChecked();
  });

  const gate = encounterSceneFixture('scene-1', 'The gate');
  const evening = { __typename: 'EncounterSession', sessionId: 'session-1', title: 'Session 1' };
  const prepared = () => [
    encounterFixture({ scenes: [gate], session: evening }),
    encounterFixture({ id: 'encounter-2', title: 'Rats', scenes: [gate], isPlayed: true }),
    encounterFixture({ id: 'encounter-3', title: 'Toad pond' }),
  ];
  const titles = () =>
    ['Ambush at the docks', 'Rats', 'Toad pond'].filter((title) =>
      screen.queryByRole('link', { name: new RegExp(`^${title}`) }),
    );

  it('links the scene and the session of an encounter', async () => {
    const { container } = openEncounters(prepared(), { path: list });

    const items = await screen.findByRole('list', { name: 'Encounters' });
    expect(within(items).getAllByRole('link', { name: 'Scene: The gate' })[0]).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/articles/scene-1',
    );
    expect(within(items).getByRole('link', { name: 'Session: Session 1' })).toHaveAttribute(
      'href',
      '/campaigns/campaign-1/sessions/session-1',
    );
    expect(within(items).getByRole('link', { name: /^Rats/ })).toHaveTextContent('Played');
    await expectNoAxeViolations(container);
  });

  it('filters by scene and session and hides played encounters', async () => {
    const { user, router } = openEncounters(prepared(), { path: list });

    await user.click(await screen.findByRole('button', { name: 'Filter by scene: All scenes' }));
    await user.click(await screen.findByRole('option', { name: 'The gate' }));
    expect(titles()).toEqual(['Ambush at the docks', 'Rats']);

    await user.click(screen.getByRole('switch', { name: 'Hide played' }));
    expect(titles()).toEqual(['Ambush at the docks']);
    expect(router.state.location.search).toBe('?scene=scene-1&played=hide');

    await user.click(screen.getByRole('button', { name: 'Filter by session: All sessions' }));
    await user.click(await screen.findByRole('option', { name: 'Without session' }));
    expect(screen.getByText('No encounter matches.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show all encounters' }));
    expect(titles()).toHaveLength(3);
    expect(router.state.location.search).toBe('');
  });

  it.each([
    ['scene', 'By scene', ['The gate', 'Without scene'], [2, 1]],
    ['session', 'By session', ['Session 1', 'Without session'], [1, 2]],
  ])('groups by %s', async (group, option, names, counts) => {
    const { container, user, router } = openEncounters(prepared(), { path: list });

    await user.click(await screen.findByRole('combobox', { name: 'Group by' }));
    await user.click(await screen.findByRole('option', { name: option }));

    expect(router.state.location.search).toBe(`?group=${group}`);
    const groups = names.map((name) => screen.getByRole('list', { name }));
    expect(groups.map((items) => within(items).getAllByRole('listitem').length)).toEqual(counts);
    await expectNoAxeViolations(container);
  });

  it('ignores unknown filters and keeps the known ones when an encounter is opened, deleted and restored', async () => {
    const search = '?scene=gone&session=none&group=scene';
    const { user, router } = openEncounters(prepared(), { path: `${list}${search}` });

    clickOutsideAct(await screen.findByRole('link', { name: /^Rats/ }));
    await screen.findByRole('button', { name: 'Delete Rats' });
    expect(titles()).toEqual(['Rats', 'Toad pond']);
    expect(router.state.location).toMatchObject({ pathname: `${list}/encounter-2`, search });

    await user.click(await screen.findByRole('button', { name: 'Delete Rats' }));
    await waitFor(() => expect(router.state.location).toMatchObject({ pathname: list, search }));
    await user.click(await screen.findByRole('button', { name: /Undo/ }));
    await waitFor(() => expect(router.state.location).toMatchObject({ pathname: `${list}/encounter-2`, search }));
  });

  it('marks an encounter as played and back by hand, and keeps it open when it is filtered out', async () => {
    const { user, calls } = openEncounters([encounterFixture()], { path: `${page}?played=hide` });

    const played = await screen.findByRole('switch', { name: 'Played' });
    await user.click(played);
    await waitFor(() => expect(played).toBeChecked());
    expect(titles()).toEqual([]);
    expect(screen.getByRole('heading', { level: 2, name: 'Ambush at the docks' })).toBeInTheDocument();

    await user.click(played);
    await waitFor(() => expect(titles()).toEqual(['Ambush at the docks']));
    expect(inputsOf(calls, 'setEncounterPlayed')).toEqual([
      { id: 'encounter-1', isPlayed: true },
      { id: 'encounter-1', isPlayed: false },
    ]);
  });

  it('says when an encounter could not be marked as played', async () => {
    const { user, failures } = openEncounters([encounterFixture()]);
    failures.set('setEncounterPlayed', 'Somebody else changed it.');

    await user.click(await screen.findByRole('switch', { name: 'Played' }));

    expect(await screen.findByText('Somebody else changed it.')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Played' })).not.toBeChecked();
  });

  it('keeps the encounters from players', async () => {
    openEncounters([], { path: list, campaign: { viewerRole: 'PLAYER', viewerCanEdit: false } });

    expect(await screen.findByText('Only the game masters see the encounters')).toBeInTheDocument();
    const modes = screen.getByRole('navigation', { name: 'Campaign modes' });
    expect(within(modes).queryByRole('link', { name: 'Plan' })).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Planning' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Encounters' })).not.toBeInTheDocument();
  });

  it('says when an encounter no longer exists', async () => {
    openEncounters([]);

    expect(await screen.findByText('This encounter no longer exists')).toBeInTheDocument();
  });

  it('speaks German', async () => {
    openEncounters([encounterFixture()], { locale: Locale.German });

    const difficulty = await screen.findByRole('region', { name: 'Schwierigkeit' });
    expect(difficulty).toHaveTextContent('Moderat · 250 EP');
  });
});
