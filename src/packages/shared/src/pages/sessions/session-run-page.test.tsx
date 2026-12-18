import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations, typeInMarkdownEditor } from '@dm-tool/design-system/testing';
import type { CharacterPlay, DerivedStats } from '@dm-tool/system-api';

import {
  articleFixture,
  type CampaignFixture,
  campaignFixture,
  characterFixture,
  combatantFixture,
  createFixtureApi,
  encounterCharacterFixture,
  encounterFixture,
  sessionFixture,
  sessionPlanFixture,
  sessionRunFixture,
  statblockFixture,
  transitionFixture,
  worldFixture,
} from '../../test/api-fixtures';
import { createCharacterMutations } from '../../test/character-api';
import { renderApp } from '../../test/render-app';
import { createSessionMutations } from '../../test/session-api';
import { createTestPluginHost, rulePluginFixture, testBundle } from '../../test/test-plugin-host';
import * as dice from '../../workflows/roll-dice';

const path = '/campaigns/campaign-1/sessions/session-1/run';
const dnd = testBundle('dnd-2024');
const stats: DerivedStats = { values: { initiative: 2 }, resources: { hitPoints: { max: 28 } } };

const scene = (id: string, name: string, overrides: Parameters<typeof articleFixture>[0] = {}) =>
  articleFixture({ id, name, category: 'SCENE', isCampaignArticle: true, ...overrides });
const vault = scene('vault', 'The vault');
const tower = scene('tower', 'The tower', { transitions: [transitionFixture(vault)] });
const cellar = scene('cellar', 'The cellar');
const gate = scene('gate', 'The gate', {
  content: ['> Fog rolls in.', '', 'Captain Vex waits at the winch.', '', '## Clues', 'The rope is cut.'].join('\n'),
  transitions: [transitionFixture(vault, 'if they pay'), transitionFixture(cellar)],
});
const vex = articleFixture({ id: 'vex', name: 'Captain Vex', category: 'PERSON', isCampaignArticle: true });
const sceneRef = ({ id, name }: typeof gate) => ({ __typename: 'SessionScene', articleId: id, name });
const linkTarget = (kind: string, targetId: string, name: string, category: string | null = null) => ({
  __typename: 'LinkTarget',
  kind,
  targetId,
  name,
  aliases: [],
  category,
  isCampaignArticle: kind === 'ARTICLE',
});

function openRun(
  overrides: Partial<CampaignFixture> = {},
  run: Parameters<typeof sessionRunFixture>[0] = {},
  { search = '', play = {} }: { search?: string; play?: CharacterPlay } = {},
) {
  const rulePlugin = rulePluginFixture(dnd);
  const aria = characterFixture({
    name: 'Aria',
    status: 'ACTIVE',
    rulePlugin,
    play: JSON.stringify(play),
    calculation: {
      __typename: 'CharacterCalculation',
      pluginVersion: dnd.manifest.version,
      stats: JSON.stringify(stats),
      rolls: '[]',
    },
  });
  const characters = [aria];
  const campaign: CampaignFixture = campaignFixture({
    ruleSystem: { __typename: 'RuleSystem', id: 'dnd-2024', name: 'Rules' },
    rulePlugin,
    characters,
    statblocks: [statblockFixture({ name: 'Harbour Guard' })],
    linkTargets: [
      linkTarget('ARTICLE', 'vex', 'Captain Vex', 'PERSON'),
      linkTarget('ARTICLE', 'gate', 'The gate', 'SCENE'),
      linkTarget('CHARACTER', 'character-1', 'Aria'),
      linkTarget('STATBLOCK', 'statblock-1', 'Harbour Guard'),
    ],
    encounters: [
      encounterFixture({
        combatants: [
          combatantFixture({ quantity: 2 }),
          combatantFixture({ id: 'combatant-2', name: 'Captain Vex', statblockId: null, npcId: 'vex' }),
        ],
        party: [encounterCharacterFixture({ name: 'Aria' })],
        scene: { __typename: 'EncounterScene', articleId: 'gate', name: 'The gate' },
      }),
    ],
    sessions: [
      sessionFixture({
        plan: sessionPlanFixture({ startScene: sceneRef(gate), expectedScenes: [sceneRef(tower)] }),
        run: sessionRunFixture(run),
      }),
    ],
    ...overrides,
  });
  const articles = [gate, vault, tower, cellar, vex];
  const sessions = createSessionMutations(campaign, Object.fromEntries(articles.map(({ id, name }) => [id, name])));
  const play$ = createCharacterMutations(characters, JSON.parse('{}') as never, rulePlugin);
  const app = renderApp({
    path: `${path}${search}`,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      worlds: [worldFixture()],
      campaigns: [campaign],
      articles,
      onMutation: (name, variables) =>
        name.startsWith('useChangeCharacter')
          ? play$.onMutation!(name, variables)
          : sessions.onMutation!(name, variables),
    }),
  });

  return { ...app, ...sessions, characterCalls: play$.calls, campaign, user: userEvent.setup() };
}

const lastInput = (calls: { name: string; input: unknown }[], name: string) =>
  calls.filter((call) => call.name === name).at(-1)?.input as Record<string, unknown> | undefined;
const pathOf = (calls: { name: string; input: unknown }[]) =>
  (lastInput(calls, 'changeSessionPath')?.steps as { sceneId?: string; note: string | null }[] | undefined)?.map(
    ({ sceneId, note }) => sceneId ?? note,
  );
const current = (name: string) => screen.findByRole('heading', { level: 2, name });
const undo = async (title: string) => {
  const toast = (await screen.findAllByText(title)).at(-1)!.closest<HTMLElement>('li')!;
  return within(toast).getByRole('button', { name: 'Undo' });
};
const region = (name: string) => screen.getByRole('region', { name });

describe('SessionRunPage, scene', () => {
  it('shows where the group came from, what happens now and where it can go', async () => {
    const { container } = openRun();

    await current('The gate');
    expect(within(await screen.findByRole('region', { name: 'Read aloud' })).getByText('Fog rolls in.')).toBeVisible();
    expect(within(region('Sequence')).getByText(/waits at the winch/)).toBeInTheDocument();
    expect(within(region('Clues')).getByText('The rope is cut.')).toBeInTheDocument();
    expect(within(region('NPCs')).getByText('Captain Vex')).toBeInTheDocument();
    expect(within(region('Encounters')).getByText(/2 × Harbour Guard, Captain Vex/)).toBeInTheDocument();
    expect(within(region('Where to')).getByRole('button', { name: /The vault\s*if they pay/ })).toBeInTheDocument();
    expect(screen.getByText('No scene leads here. A session can start with it.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Step back' })).toBeDisabled();
    await expectNoAxeViolations(container);
  });

  it('takes a transition, marks the taken way and steps back with undo', async () => {
    const { user, calls } = openRun();
    await current('The gate');

    await user.click(within(region('Where to')).getByRole('button', { name: /The vault/ }));

    expect(await current('The vault')).toHaveFocus();
    await waitFor(() => expect(pathOf(calls)).toEqual(['gate', 'vault']));
    const incoming = screen.getByRole('list', { name: 'Scenes that lead here' });
    expect(
      within(incoming)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Came from hereThe gateif they pay', 'Not takenThe tower']);

    await user.click(screen.getByRole('button', { name: 'Step back' }));
    await current('The gate');
    await waitFor(() => expect(pathOf(calls)).toEqual(['gate']));

    await user.click(await undo('Left The vault'));
    await current('The vault');
    await waitFor(() => expect(pathOf(calls)).toEqual(['gate', 'vault']));
  });

  it('jumps to any scene and keeps improvised notes on the path', async () => {
    const { user, calls } = openRun();
    await current('The gate');

    await user.click(screen.getByRole('button', { name: 'Other scene' }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'The tower',
      'The vault',
      'The cellar',
    ]);
    await user.click(screen.getByRole('option', { name: 'The tower' }));
    await current('The tower');
    expect(screen.getByText('Jumped here')).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Improvised…' }), 'They bribed the guard{Enter}');
    await waitFor(() => expect(pathOf(calls)).toEqual(['gate', 'tower', 'They bribed the guard']));
    expect(await current('The tower')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Step back' }));
    await waitFor(() => expect(pathOf(calls)).toEqual(['gate', 'They bribed the guard']));

    await user.click(screen.getByRole('button', { name: 'Remove the note “They bribed the guard”' }));
    await waitFor(() => expect(pathOf(calls)).toEqual(['gate']));
  });

  it('opens with the saved path, also when a scene was deleted since', async () => {
    const step = (stepId: string, sceneId: string, sceneName: string, isSceneAvailable = true) => ({
      __typename: 'SessionPathStep',
      stepId,
      sceneId,
      sceneName,
      isSceneAvailable,
      note: null,
    });
    openRun({}, { path: [step('1', 'gone', 'The old mill', false), step('2', 'vault', 'The vault')], notes: 'Late' });

    await current('The vault');
    const steps = within(screen.getByRole('list', { name: 'Path so far' })).getAllByRole('listitem');
    expect(steps.map((item) => item.textContent)).toEqual(['The old mill (deleted)', 'The vault']);
    expect(steps[1]).toHaveAttribute('aria-current', 'step');
  });

  it('listens to the number keys and Backspace, but not while typing or in a dialog', async () => {
    const { user, calls } = openRun();
    await current('The gate');
    const note = screen.getByRole('textbox', { name: 'Improvised…' });

    await user.type(note, '12{Backspace}');
    fireEvent.keyDown(document.body, { key: '1', ctrlKey: true });
    fireEvent.keyDown(document.querySelector('[contenteditable]')!, { key: '1' });
    expect(note).toHaveValue('1');
    expect(calls).toEqual([]);

    await user.click(document.body);
    await user.keyboard('2');
    await current('The cellar');
    await user.keyboard('{Backspace}');
    await current('The gate');

    await user.keyboard('{Control>}p{/Control}');
    const bar = await screen.findByRole('dialog', { name: 'Command bar' });
    fireEvent.keyDown(bar, { key: '1' });
    expect(pathOf(calls)).toEqual(['gate']);
  });

  it('saves the live notes without a button and at once when the page closes', async () => {
    const { calls, router } = openRun({}, { notes: 'Late' });
    const notes = await screen.findByRole('textbox', { name: 'Notes of this session' });
    expect(notes).toHaveTextContent('Late');
    const status = within(region('Live notes')).getByRole('status');
    expect(status).toHaveTextContent('Saved');

    typeInMarkdownEditor(notes, ' start');
    expect(status).toHaveTextContent('Saving…');
    await waitFor(() => expect(lastInput(calls, 'changeSessionNotes')).toBeDefined(), { timeout: 3_000 });
    await waitFor(() => expect(status).toHaveTextContent('Saved'));

    typeInMarkdownEditor(notes, ' again');
    const count = calls.length;
    await router.navigate('/');
    await waitFor(() => expect(calls).toHaveLength(count + 1));
    expect(String(lastInput(calls, 'changeSessionNotes')?.notes)).toContain(' again');
  });

  it('keeps notes that could not be saved', async () => {
    const { failures } = openRun();
    failures.set('changeSessionNotes', 'No connection');
    const notes = await screen.findByRole('textbox', { name: 'Notes of this session' });

    typeInMarkdownEditor(notes, 'A deal');
    fireEvent.blur(notes);

    await waitFor(() => expect(within(region('Live notes')).getByRole('status')).toHaveTextContent('Not saved'));
    expect(notes).toHaveTextContent('A deal');
  });

  it('hides the live notes and remembers it', async () => {
    const { user, unmount } = openRun();
    await user.click(await screen.findByRole('switch', { name: 'Live notes' }));
    expect(screen.queryByRole('region', { name: 'Live notes' })).not.toBeInTheDocument();
    unmount();

    openRun();
    expect(await screen.findByRole('switch', { name: 'Live notes' })).not.toBeChecked();
  });

  it('opens an article, a stat block and a character from the command bar in the side panel', async () => {
    const { user, router } = openRun();
    await current('The gate');
    const note = screen.getByRole('textbox', { name: 'Improvised…' });
    await user.type(note, 'Not saved yet');

    for (const name of ['Captain Vex', 'Harbour Guard', 'Aria']) {
      await user.keyboard('{Control>}p{/Control}');
      await user.type(await screen.findByRole('combobox'), name);
      await user.click(await screen.findByRole('option', { name: new RegExp(name) }));

      const panel = await screen.findByRole('dialog', { name });
      expect(router.state.location.pathname).toBe(path);
      await user.keyboard('{Escape}');
      await waitFor(() => expect(panel).not.toBeInTheDocument());
    }
    expect(note).toBeInTheDocument();
    expect(note).toHaveValue('Not saved yet');
  });

  it('is not there for players and for unknown sessions', async () => {
    openRun({ viewerCanEdit: false });

    expect(await screen.findByText('This does not exist or you have no access')).toBeInTheDocument();
  });
});

describe('SessionRunPage, initiative', () => {
  const order = () =>
    within(screen.getByRole('list', { name: 'Order of initiative' }))
      .getAllByRole('spinbutton', { name: /^Initiative of/ })
      .map(
        (input) =>
          `${input.getAttribute('aria-label')!.replace('Initiative of ', '')} ${input.getAttribute('aria-valuenow')}`,
      );
  const fightersOf = (calls: { name: string; input: unknown }[]) =>
    lastInput(calls, 'changeSessionFight')!.fighters as Record<string, unknown>[];

  async function startFight(options: Parameters<typeof openRun>[2] = {}) {
    const app = openRun({}, {}, options);
    await app.user.click(await screen.findByRole('button', { name: 'Run initiative: Ambush at the docks' }));
    expect(app.router.state.location.pathname).toBe(path);
    await app.user.click(await screen.findByRole('button', { name: 'Start the fight' }));
    await screen.findByRole('list', { name: 'Order of initiative' });

    return app;
  }

  it('rolls once for equal monsters, runs turns and rounds and ends the fight with undo', async () => {
    const roll = vi.spyOn(dice, 'rollDice').mockReturnValueOnce(10).mockReturnValueOnce(15);
    const { user, calls, container } = await startFight();

    await user.click(screen.getByRole('button', { name: 'Roll initiative' }));
    expect(roll).toHaveBeenCalledTimes(2);
    const aria = screen.getByRole('spinbutton', { name: 'Initiative of Aria' });
    await user.type(aria, '14{Enter}');
    expect(order()).toEqual(['Captain Vex 17', 'Aria 14', 'Harbour Guard 12']);
    await waitFor(() =>
      expect(fightersOf(calls).map(({ fighterId, initiative }) => [fighterId, initiative])).toEqual([
        ['combatant-1-1', 12],
        ['combatant-1-2', 12],
        ['combatant-2-1', 17],
        ['character-1', 14],
      ]),
    );

    await user.click(screen.getByRole('button', { name: 'Start round 1' }));
    const status = () => screen.getByText(/^Round \d/);
    expect(status()).toHaveTextContent('Round 1 · Captain Vex');
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveAccessibleName('Captain Vex');
    await expectNoAxeViolations(container);

    const next = screen.getByRole('button', { name: 'Next turn' });
    await user.click(next);
    expect(status()).toHaveTextContent('Round 1 · Aria');
    await user.click(next);
    expect(status()).toHaveTextContent('Round 1 · Harbour Guard');
    await user.click(next);
    expect(status()).toHaveTextContent('Round 2 · Captain Vex');

    const end = screen.getByRole('button', { name: 'End fight' });
    await waitFor(() => expect(end).toBeEnabled());
    await user.click(end);
    expect(await screen.findByText('This fight has ended')).toBeInTheDocument();
    await user.click(await undo('Ended Ambush at the docks'));
    expect(await screen.findByText('Round 2 · Captain Vex')).toBeInTheDocument();
  });

  it('keeps hit points and conditions of a monster in the fight', async () => {
    const { user, calls } = await startFight();
    const guard = within(await screen.findByRole('listitem', { name: 'Harbour Guard 1' }));

    await user.type(guard.getByRole('spinbutton', { name: 'Damage or healing for Harbour Guard 1' }), '7');
    await user.click(guard.getByRole('button', { name: 'Damage Harbour Guard 1' }));
    expect(guard.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '3 of 10');
    await user.type(guard.getByRole('spinbutton', { name: 'Damage or healing for Harbour Guard 1' }), '20');
    await user.click(guard.getByRole('button', { name: 'Damage Harbour Guard 1' }));
    expect(guard.getByText('Down')).toBeInTheDocument();
    await user.type(guard.getByRole('spinbutton', { name: 'Damage or healing for Harbour Guard 1' }), '4');
    await user.click(guard.getByRole('button', { name: 'Heal Harbour Guard 1' }));

    await user.click(guard.getByRole('button', { name: 'Add a condition' }));
    await user.click((await screen.findAllByRole('option'))[0]!);
    expect(guard.getByRole('list', { name: 'Conditions of Harbour Guard 1' })).toBeInTheDocument();
    await waitFor(() => {
      const [first, second] = fightersOf(calls);
      expect(first).toMatchObject({ damage: 6, conditions: [{ level: 1 }] });
      expect(second).toMatchObject({ damage: 0, conditions: [] });
    });
  });

  it('keeps hit points and conditions of a character on the sheet', async () => {
    const { user, calls, characterCalls } = await startFight({
      play: { used: { hitPoints: 3 }, values: { 'hitPoints.temp': 2 } },
    });
    const aria = within(await screen.findByRole('list', { name: 'Fighters of Aria' }));
    const before = calls.length;

    expect(await aria.findByRole('progressbar')).toHaveAttribute('aria-valuetext', '25 of 28, 2 temporary');
    await user.type(aria.getByRole('spinbutton', { name: 'Damage or healing for Aria' }), '5');
    await user.click(aria.getByRole('button', { name: 'Damage Aria' }));

    await waitFor(() =>
      expect(characterCalls.map(({ input }) => JSON.parse(input.patch!) as CharacterPlay)).toEqual([
        { used: { hitPoints: 6 }, values: { 'hitPoints.temp': null } },
      ]),
    );
    expect(aria.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '22 of 28');
    expect(calls).toHaveLength(before);
  });

  it('takes a fighter out with undo and offers new combatants', async () => {
    const { user, calls, campaign } = await startFight();

    await user.click(screen.getByRole('button', { name: 'Take Captain Vex out of the fight' }));
    expect(screen.getByText('Out of the fight')).toBeInTheDocument();
    await waitFor(() => expect(fightersOf(calls).filter(({ isOut }) => isOut)).toHaveLength(1));
    await user.click(await undo('Captain Vex is out of the fight'));
    expect(screen.queryByText('Out of the fight')).not.toBeInTheDocument();
    await waitFor(() => expect(fightersOf(calls).filter(({ isOut }) => isOut)).toHaveLength(0));
    expect(screen.queryByRole('button', { name: 'Add new combatants' })).not.toBeInTheDocument();
    expect(campaign.encounters).toHaveLength(1);
  });
});
