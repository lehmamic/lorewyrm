import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { CharacterPlay } from '@lorewyrm/plugin-api';

import type { Locale } from '../../i18n/locale';
import {
  articleFixture,
  assignedNpcFixture,
  campaignFixture,
  type CharacterFixture,
  characterFixture,
  createFixtureApi,
  noVitalsFixture,
  ownerFixture,
  sessionFixture,
  sessionPlanFixture,
  sessionRunFixture,
  statblockFixture,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { caveToad, lockedEntry } from '../../test/compendium-fixtures';
import { findDetails } from '../../test/find-details';
import { renderApp } from '../../test/render-app';
import { createSessionMutations } from '../../test/session-api';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';
import { createUnsavedInputProbe } from '../../test/unsaved-input-probe';

const path = '/campaigns/campaign-1/sessions/session-1/run';
const dnd = testBundleWithPackEntries('dnd-2024');
const rulePlugin = rulePluginFixture(dnd);

const character = (id: string, name: string, overrides: Partial<CharacterFixture> = {}, play: CharacterPlay = {}) =>
  characterFixture({
    id,
    name,
    status: 'ACTIVE',
    state: JSON.stringify({ systemId: 'dnd-2024', level: 3, values: {}, choices: {}, entries: [] }),
    draft: null,
    rulePlugin,
    play: JSON.stringify(play),
    calculation: {
      __typename: 'CharacterCalculation',
      pluginVersion: dnd.manifest.version,
      stats: JSON.stringify({
        values: { armorClass: 16, 'passive.perception': 13 },
        resources: { hitPoints: { max: 28 } },
      }),
      rolls: '[]',
    },
    ...overrides,
  });

const statblockOf = (overrides: Record<string, unknown>) => ({
  __typename: 'ArticleNpc',
  appearance: null,
  background: null,
  motivation: null,
  relationships: null,
  rumours: null,
  secret: null,
  loot: [],
  vitals: noVitalsFixture(),
  statblock: {
    __typename: 'NpcStatblock',
    entryId: null,
    statblockId: null,
    characterId: null,
    choices: [],
    character: null,
    statblock: null,
    ...overrides,
  },
});

const person = (id: string, name: string, npc: Record<string, unknown> | null = null) =>
  articleFixture({ id, name, category: 'PERSON', isCampaignArticle: true, npc, content: `${name} waits.` });

type Options = {
  characters?: CharacterFixture[];
  people?: ReturnType<typeof person>[];
  run?: Parameters<typeof sessionRunFixture>[0] | null;
  hasScene?: boolean;
  failPlugin?: boolean;
  locale?: Locale;
};

function openRun(
  search: string,
  { characters = [], people = [], run = {}, hasScene = true, failPlugin = false, locale }: Options = {},
) {
  const gate = articleFixture({
    id: 'gate',
    name: 'The gate',
    category: 'SCENE',
    isCampaignArticle: true,
    assignedNpcs: people.map(({ id, name }) => assignedNpcFixture(id, name, 'gate', 'The gate')),
  });
  const campaign = campaignFixture({
    ruleSystem: { __typename: 'RuleSystem', id: 'dnd-2024', name: 'Rules' },
    rulePlugin,
    characters,
    sessions: [
      sessionFixture({
        plan: sessionPlanFixture({
          startScene: hasScene ? { __typename: 'SessionScene', articleId: 'gate', name: 'The gate' } : null,
        }),
        run: run && sessionRunFixture(run),
      }),
    ],
  });
  const sessions = createSessionMutations(campaign, { gate: 'The gate' });
  const play = createCharacterMutations(characters, JSON.parse('{}') as never, rulePlugin);
  const { probe, hasUnsavedInput } = createUnsavedInputProbe();
  const app = renderApp({
    shellExtension: probe,
    path: `${path}${search}`,
    locale,
    createPluginHost: () => createTestPluginHost([dnd]),
    fetchGraphQL: createFixtureApi({
      campaigns: [campaign],
      articles: [gate, ...people],
      compendium: [caveToad, lockedEntry],
      onQuery: (name) => {
        if (failPlugin && /plugin/i.test(name)) {
          throw new Error('No connection');
        }
        return {};
      },
      onMutation: (name, variables) =>
        name.startsWith('useChangeCharacter')
          ? play.onMutation!(name, variables)
          : sessions.onMutation!(name, variables),
    }),
  });
  const sent = (name: string) =>
    vi
      .mocked(app.fetchGraphQL)
      .mock.calls.map(([request]) => request)
      .filter(({ query }) => query.includes(`query ${name}(`))
      .map(({ variables }) => variables as Record<string, unknown>);

  return { ...app, sessions, hasUnsavedInput, sent, user: userEvent.setup() };
}

const openTab = (name: string) => act(async () => void fireEvent.mouseDown(screen.getByRole('tab', { name })));
const card = async (name: string) => (await screen.findByRole('link', { name })).closest<HTMLElement>('li')!;
const valuesOf = (item: HTMLElement) =>
  Object.fromEntries(
    [...item.querySelectorAll('dt')].map((term) => [term.textContent, term.nextElementSibling?.textContent]),
  );

describe('The NPCs of a running session', () => {
  const people = [
    person('bram', 'Bram', statblockOf({ entryId: caveToad.id })),
    person(
      'mira',
      'Mira',
      statblockOf({
        statblockId: 'statblock-1',
        statblock: statblockFixture({ data: JSON.stringify({ ac: 15, hp: 31, senses: 'Passive Perception 12' }) }),
      }),
    ),
    person(
      'oda',
      'Oda',
      statblockOf({ characterId: 'hero', character: character('hero', 'Oda the Bold', { npcArticleId: 'oda' }) }),
    ),
    person('pim', 'Pim'),
    person('quill', 'Quill', statblockOf({ entryId: lockedEntry.id })),
    person('rook', 'Rook', statblockOf({ statblockId: 'gone' })),
  ];

  it('shows the values of every kind of stat block and says when there is none', async () => {
    const { container } = openRun('?tab=npcs', { people });

    await waitFor(async () =>
      expect(valuesOf(await card('Bram'))).toEqual({ 'Hit Points': '9', 'Armor Class': '11', Initiative: '+1' }),
    );
    await waitFor(async () =>
      expect(valuesOf(await card('Mira'))).toMatchObject({
        'Hit Points': '31',
        'Armor Class': '15',
        'Passive Perception': '12',
      }),
    );
    expect(within(await card('Oda')).getByRole('progressbar')).toHaveAttribute('aria-valuetext', '28 of 28');
    expect(valuesOf(await card('Oda'))).toMatchObject({ 'Armor Class': '16', 'Passive Perception': '13' });
    expect(await card('Pim')).toHaveTextContent('No stat block');
    expect(await card('Quill')).toHaveTextContent('This entry is locked');
    expect(await card('Rook')).toHaveTextContent('This stat block no longer exists');
    await expectNoAxeViolations(container);
  });

  it('opens the NPC beside the cards with one click and marks its card', async () => {
    const { user, router } = openRun('?tab=npcs', { people });
    await waitFor(async () => expect(await card('Bram')).toHaveTextContent('Armor Class'));

    // Why: the panel suspends, and React drops its retry when the click is not in an awaited act.
    const link = screen.getByRole('link', { name: 'Bram' });
    await act(() => user.click(link));

    expect(await findDetails('Bram')).toHaveTextContent('Bram waits.');
    expect(router.state.location.pathname).toBe(path);
    expect(router.state.location.search).toContain('tab=npcs');
    expect(screen.getByRole('link', { name: 'Bram', current: true })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mira' })).not.toHaveAttribute('aria-current');
  });

  it('keeps the names when the rules cannot be loaded', async () => {
    openRun('?tab=npcs', { people, failPlugin: true });

    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(await card('Bram')).toBeVisible();
  });

  it('asks for at most 50 NPCs at once', async () => {
    const crowd = Array.from({ length: 51 }, (_, index) => person(`guard-${index}`, `Guard ${index}`));
    const { sent } = openRun('?tab=npcs', { people: crowd });

    // Why: a role query over 51 cards is slow enough in CI to use up the whole wait.
    await waitFor(() => expect(screen.queryAllByText('No stat block')).toHaveLength(51));
    await waitFor(() => expect(sent('npcCardsQuery').map(({ ids }) => (ids as string[]).length)).toEqual([50, 1]));
  });

  it('leads to the scene when there is no scene or nobody in it', async () => {
    const { user, router } = openRun('?tab=npcs', { hasScene: false });

    expect(await screen.findByText('No scene yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Go to the scene' }));

    expect(router.state.location.search).not.toContain('tab=');
    expect(screen.getByRole('tab', { name: 'Scene' })).toHaveAttribute('aria-selected', 'true');
  });

  it('says when nobody is in the scene', async () => {
    openRun('?tab=npcs');

    expect(await screen.findByText('No NPC in this scene yet.')).toBeInTheDocument();
  });
});

describe('The characters of a running session', () => {
  const characters = () => [
    character('aria', 'Aria', {}, { used: { hitPoints: 9 }, values: { 'hitPoints.temp': 4 } } as CharacterPlay),
    character('bram', 'Bram', { owner: ownerFixture('user-2', 'Tavi Reed') }),
    character('cleo', 'Cleo', { status: 'DEAD' }),
    character('dorn', 'Dorn', { owner: null }),
    character('edda', 'Edda', { npcArticleId: 'npc-1' }),
  ];
  const group = () => screen.findByRole('toolbar', { name: 'Here in this session' });

  it('shows the active characters of players with what is left of their hit points', async () => {
    const { container } = openRun('?tab=characters', { characters: characters() });

    await waitFor(async () =>
      expect(within(await card('Aria')).getByRole('progressbar')).toHaveAttribute(
        'aria-valuetext',
        '19 of 28, 4 temporary',
      ),
    );
    expect(valuesOf(await card('Aria'))).toMatchObject({ 'Armor Class': '16', 'Passive Perception': '13' });
    expect(await card('Bram')).toHaveTextContent('Played by Tavi Reed');
    expect(
      within(await group())
        .getAllByRole('button')
        .map(({ textContent }) => textContent),
    ).toEqual(['Aria', 'Bram']);
    await expectNoAxeViolations(container);
  });

  it('shows an NPC that accompanies the group here and no longer among the NPCs', async () => {
    const companion = { owner: null, viewerIsOwner: false, isCompanion: true, companionArticleId: 'vex' };
    const { user } = openRun('?tab=characters', {
      characters: [character('sheet-of-vex', 'Vex', companion)],
      people: [person('vex', 'Captain Vex'), person('bram', 'Bram')],
    });

    expect(await card('Vex')).toHaveTextContent('Accompanies the group');

    await user.click(screen.getByRole('tab', { name: 'NPCs' }));
    await waitFor(async () => expect(await card('Bram')).toBeInTheDocument());
    expect(screen.queryByRole('link', { name: 'Captain Vex' })).not.toBeInTheDocument();
  });

  it('leaves out who is not here, saves it and brings them back', async () => {
    const { user, sessions } = openRun('?tab=characters', { characters: characters(), run: null });
    const chip = within(await group()).getByRole('button', { name: 'Bram' });
    expect(chip).toHaveAttribute('aria-pressed', 'true');

    await user.click(chip);

    expect(chip).toHaveAttribute('aria-pressed', 'false');
    expect(chip).toHaveFocus();
    expect(screen.queryByRole('link', { name: 'Bram' })).not.toBeInTheDocument();
    await user.click(chip);
    expect(await card('Bram')).toBeVisible();
    await waitFor(() =>
      expect(
        sessions.calls.filter(({ name }) => name === 'setSessionCharacterPresence').map(({ input }) => input),
      ).toEqual([
        { id: 'session-1', characterId: 'bram', isPresent: false },
        { id: 'session-1', characterId: 'bram', isPresent: true },
      ]),
    );
  });

  it('opens with who was left out and says when nobody is here', async () => {
    const { user } = openRun('?tab=characters', {
      characters: characters(),
      run: { absentCharacterIds: ['bram', 'deleted'] },
    });

    expect(await card('Aria')).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Bram' })).not.toBeInTheDocument();
    await user.click(within(await group()).getByRole('button', { name: 'Aria' }));

    expect(await screen.findByText('Nobody is here in this session.')).toBeInTheDocument();
  });

  it('takes the choice back and says so when it cannot be saved', async () => {
    const { user, sessions } = openRun('?tab=characters', { characters: characters() });
    sessions.failures.set('setSessionCharacterPresence', 'No connection');

    await user.click(within(await group()).getByRole('button', { name: 'Bram' }));

    expect(await screen.findByText('That did not work')).toBeInTheDocument();
    expect(await card('Bram')).toBeVisible();
  });

  it('opens the sheet beside the cards and keeps the names without rules', async () => {
    const { user, router } = openRun('?tab=characters', { characters: characters(), failPlugin: true });

    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
    await user.click(await screen.findByRole('link', { name: 'Aria' }));

    await findDetails('Aria');
    expect(router.state.location.pathname).toBe(path);
  });

  it('says when no player has a character', async () => {
    openRun('?tab=characters', { characters: [character('dorn', 'Dorn', { owner: null })] });

    expect(await screen.findByText('No characters yet')).toBeInTheDocument();
  });
});

describe('The tabs of a running session', () => {
  it('load only when they are opened, and again when they are shown again', async () => {
    const { sent, router } = openRun('', { characters: [character('aria', 'Aria')] });
    await screen.findByRole('heading', { level: 2, name: 'The gate' });
    expect(sent('charactersTabQuery')).toHaveLength(0);

    await openTab('Characters');
    expect(await card('Aria')).toBeVisible();
    expect(router.state.location.search).toContain('tab=characters');
    const loaded = sent('charactersTabQuery').length;

    await openTab('NPCs');
    await openTab('Characters');
    expect(await card('Aria')).toBeVisible();
    await waitFor(() => expect(sent('charactersTabQuery').length).toBeGreaterThan(loaded));
  });

  it('keep what is typed in the scene and announce it while another tab is shown', async () => {
    const { user, hasUnsavedInput } = openRun('');
    await user.type(await screen.findByRole('textbox', { name: 'Improvised…' }), 'A bribe');

    for (const tab of ['NPCs', 'Characters', 'Encounter']) {
      await openTab(tab);
      expect(screen.queryByRole('textbox', { name: 'Improvised…' })).not.toBeInTheDocument();
      expect(hasUnsavedInput()).toBe(true);
    }
    await openTab('Scene');

    expect(await screen.findByRole('textbox', { name: 'Improvised…' })).toHaveValue('A bribe');
  });
});
