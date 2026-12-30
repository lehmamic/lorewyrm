import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations, markdownEditorView, typeInMarkdownEditor } from '@lorewyrm/design-system/testing';
import type { CharacterPlay, DerivedStats } from '@lorewyrm/plugin-api';

import {
  type ArticleFixture,
  articleFixture,
  assignedNpcFixture,
  type CampaignFixture,
  campaignFixture,
  characterFixture,
  combatantFixture,
  createFixtureApi,
  encounterCharacterFixture,
  encounterFixture,
  encounterSceneFixture,
  sessionFixture,
  sessionPlanFixture,
  sessionRunFixture,
  statblockFixture,
  transitionFixture,
  worldFixture,
} from '../../test/api-fixtures';
import { createArticleNpcMutations } from '../../test/article-npc-api';
import { createCharacterMutations } from '../../test/character-api';
import { clickOutsideAct } from '../../test/click-outside-act';
import { findDetails } from '../../test/find-details';
import { renderApp } from '../../test/render-app';
import { createSessionMutations } from '../../test/session-api';
import { stubElementWidth } from '../../test/stub-element-width';
import { createTestPluginHost, rulePluginFixture, testBundleWithPackEntries } from '../../test/test-plugin-host';
import { createUnsavedInputProbe } from '../../test/unsaved-input-probe';
import * as dice from '../../workflows/roll-dice';

const path = '/campaigns/campaign-1/sessions/session-1/run';
const dnd = testBundleWithPackEntries('dnd-2024');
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
  {
    search = '',
    play = {},
    people = [],
    played = [],
    prepare = () => undefined,
  }: {
    search?: string;
    play?: CharacterPlay;
    people?: ArticleFixture[];
    played?: string[];
    prepare?: (campaign: CampaignFixture) => void;
  } = {},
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
      ...people.map(({ id, name }) => linkTarget('ARTICLE', id, name, 'PERSON')),
    ],
    encounters: [
      encounterFixture({
        combatants: [
          combatantFixture({ quantity: 2 }),
          combatantFixture({ id: 'combatant-2', name: 'Captain Vex', statblockId: null, npcId: 'vex' }),
        ],
        party: [encounterCharacterFixture({ name: 'Aria' })],
        scenes: [encounterSceneFixture('gate', 'The gate')],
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
  prepare(campaign);
  const articles = [gate, vault, tower, cellar, vex, ...people].map((article) => ({
    ...article,
    isPlayed: played.includes(article.id) || article.isPlayed,
  }));
  const sessions = createSessionMutations(campaign, Object.fromEntries(articles.map(({ id, name }) => [id, name])));
  const sceneNpcs = createArticleNpcMutations(articles);
  const held = new Map<string, Promise<void>>();
  const started: string[] = [];
  const hold = (name: string) => {
    let resolve = () => {};
    held.set(name, new Promise<void>((settle) => (resolve = settle)));
    return () => {
      held.delete(name);
      resolve();
    };
  };
  const play$ = createCharacterMutations(characters, JSON.parse('{}') as never, rulePlugin);
  const failing = new Set<string>();
  const failQuery = (name: string) => {
    failing.add(name);
    return () => void failing.delete(name);
  };
  const { probe, hasUnsavedInput } = createUnsavedInputProbe();
  const app = renderApp({
    shellExtension: probe,
    path: `${path}${search}`,
    createPluginHost: () => createTestPluginHost([]),
    fetchGraphQL: createFixtureApi({
      worlds: [worldFixture()],
      campaigns: [campaign],
      articles,
      onQuery: (name) => {
        if (failing.has(name)) {
          throw new Error('No connection');
        }
        return {};
      },
      onMutation: async (name, variables) => {
        started.push(name);
        await held.get(name);
        if (name === 'useSetArticleNpcMutation') {
          return sceneNpcs.onMutation!(name, variables);
        }
        return name.startsWith('useChangeCharacter')
          ? play$.onMutation!(name, variables)
          : sessions.onMutation!(name, variables);
      },
    }),
  });

  return {
    ...app,
    ...sessions,
    hasUnsavedInput,
    characterCalls: play$.calls,
    characterFailures: play$.fail,
    characters,
    hold,
    started,
    failQuery,
    campaign,
    articles,
    sceneNpcCalls: sceneNpcs.calls,
    sceneNpcFailures: sceneNpcs.failures,
    user: userEvent.setup(),
  };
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
const notesField = () => screen.findByRole('textbox', { name: 'Notes of this session' });
const notesPanel = () => screen.getByRole('complementary', { name: 'Tool: Live notes' });
const notesStatus = () => within(notesPanel()).getByRole('status');
const railButton = async (name: string) =>
  within(await screen.findByRole('navigation', { name: 'Tools' })).findByRole('button', { name });
const openNotes = async (user: UserEvent) => {
  await user.click(await railButton('Live notes'));
  return notesField();
};
const openInitiative = () => act(async () => void fireEvent.mouseDown(screen.getByRole('tab', { name: 'Encounter' })));
const runInitiative = async (user: UserEvent) => {
  const button = await screen.findByRole('button', { name: 'Run initiative: Ambush at the docks' });
  // Why: the tab suspends, and React drops its retry when the click is not in an awaited act.
  await act(() => user.click(button));
};

describe('SessionRunPage, books of the campaign', () => {
  it('asks for unlocked books only, also for the details beside the fight', async () => {
    const entry = encodeURIComponent('compendium:dnd-2024:spell:ember-dart');
    const { fetchGraphQL } = openRun(
      {},
      {},
      {
        search: `?tab=initiative&encounter=encounter-1&tool=details&entry=${entry}`,
        play: { conditions: { 'dnd-2024:condition:prone': 1 } },
      },
    );
    const sent = (query: RegExp) =>
      vi
        .mocked(fetchGraphQL)
        .mock.calls.filter(([request]) => query.test(request.query))
        .map(([request]) => request.variables);

    await screen.findByRole('button', { name: 'Start the fight' });
    await waitFor(() => expect(sent(/query loadRuleEntries/)).not.toHaveLength(0));
    await waitFor(() => expect(sent(/query compendiumPeekQuery\(/)).not.toHaveLength(0));

    expect(new Set(sent(/query loadRuleEntries/).map(({ onlyUnlocked }) => onlyUnlocked))).toEqual(new Set([true]));
    expect(new Set(sent(/query compendiumPeekQuery\(/).map(({ includeOwnBooks }) => includeOwnBooks))).toEqual(
      new Set([false]),
    );
  });
});

describe('SessionRunPage, view in the URL', () => {
  it('restores the tab and the encounter and goes back to the tab before', async () => {
    const encounters = ['encounter-1', 'encounter-2'].map((id) => encounterFixture({ id, title: `Fight ${id}` }));
    const { user, router } = openRun({ encounters }, {}, { search: '?tab=initiative&encounter=encounter-2' });

    expect(await screen.findByRole('tab', { name: 'Encounter' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByRole('button', { name: 'Encounter' })).toHaveTextContent('Fight encounter-2');

    await user.click(screen.getByRole('tab', { name: 'Scene' }));
    expect(router.state.location.search).toBe('?encounter=encounter-2');
    await act(() => router.navigate(-1));

    expect(screen.getByRole('tab', { name: 'Encounter' })).toHaveAttribute('aria-selected', 'true');
  });

  it('stays on the tab after going back when the tab left gets the focus again', async () => {
    const { user, router } = openRun({}, {}, { search: '?tab=initiative' });
    await user.click(await screen.findByRole('tab', { name: 'Scene' }));
    await act(() => router.navigate(-1));

    const left = screen.getByRole('tab', { name: 'Scene' });
    act(() => left.blur());
    act(() => left.focus());

    expect(router.state.location.search).toBe('?tab=initiative');
  });

  it('shows the scene for an unknown tab', async () => {
    openRun({}, {}, { search: '?tab=nothing&encounter=nothing' });

    expect(await screen.findByRole('tab', { name: 'Scene' })).toHaveAttribute('aria-selected', 'true');
  });
});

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
    const notes = await openNotes(user);

    await user.type(note, '12{Backspace}');
    fireEvent.keyDown(document.body, { key: '1', ctrlKey: true });
    fireEvent.keyDown(notes, { key: '1' });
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
    const { user, calls, router } = openRun({}, { notes: 'Late' });
    const notes = await openNotes(user);
    expect(notes).toHaveTextContent('Late');
    const status = notesStatus();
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

  it('does not save older notes over newer ones after a failed save', async () => {
    const { user, calls, failures, hold, started } = openRun();
    const notes = await openNotes(user);
    const status = notesStatus();
    const releaseFirst = hold('useChangeSessionNotesMutation');

    typeInMarkdownEditor(notes, 'A deal');
    fireEvent.blur(notes);
    typeInMarkdownEditor(notes, ' and a betrayal');
    fireEvent.blur(notes);
    await waitFor(() => expect(started).toHaveLength(1));
    failures.set('changeSessionNotes', 'No connection');
    releaseFirst();
    const releaseSecond = hold('useChangeSessionNotesMutation');
    expect(await screen.findByText('That did not work')).toBeInTheDocument();
    expect(status).toHaveTextContent('Saving…');
    failures.clear();
    releaseSecond();
    await waitFor(() => expect(status).toHaveTextContent('Saved'));

    await openInitiative();
    await user.click(screen.getByRole('tab', { name: 'Scene' }));
    expect(await screen.findByRole('textbox', { name: 'Notes of this session' })).toHaveTextContent('betrayal');
    expect(calls.map(({ name }) => name)).toEqual(['changeSessionNotes', 'changeSessionNotes']);
    expect(String(lastInput(calls, 'changeSessionNotes')?.notes)).toContain('betrayal');
  });

  it('announces notes and an improvised note as unsaved input until they are saved', async () => {
    const { user, failures, hasUnsavedInput } = openRun();
    const notes = await openNotes(user);
    expect(hasUnsavedInput()).toBe(false);

    typeInMarkdownEditor(notes, 'A deal');
    expect(hasUnsavedInput()).toBe(true);
    fireEvent.blur(notes);
    await waitFor(() => expect(hasUnsavedInput()).toBe(false));

    failures.set('changeSessionNotes', 'No connection');
    typeInMarkdownEditor(notes, ' and a betrayal');
    fireEvent.blur(notes);
    await waitFor(() => expect(notesStatus()).toHaveTextContent('Not saved'));
    expect(hasUnsavedInput()).toBe(true);
    failures.clear();
    typeInMarkdownEditor(notes, '!');
    fireEvent.blur(notes);
    await waitFor(() => expect(hasUnsavedInput()).toBe(false));

    await user.type(screen.getByRole('textbox', { name: 'Improvised…' }), 'A bribe');
    expect(hasUnsavedInput()).toBe(true);
    await user.keyboard('{Enter}');
    expect(hasUnsavedInput()).toBe(false);
  });

  it('keeps notes that could not be saved and sends them again', async () => {
    const { user, calls, failures } = openRun();
    failures.set('changeSessionNotes', 'No connection');
    const notes = await openNotes(user);

    typeInMarkdownEditor(notes, 'A deal');
    fireEvent.blur(notes);

    await waitFor(() => expect(notesStatus()).toHaveTextContent('Not saved'));
    expect(notes).toHaveTextContent('A deal');

    failures.clear();
    await openInitiative();
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls[1]).toEqual(calls[0]);
  });

  it('does not hear the keys of the tool panel', async () => {
    const { user, calls } = openRun();
    await current('The gate');

    await user.click(screen.getByRole('button', { name: 'Details' }));
    await screen.findByText('Nothing chosen yet');
    await user.keyboard('2{Backspace}');

    await current('The gate');
    expect(calls).toEqual([]);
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

      const panel = await findDetails(name);
      expect(router.state.location.pathname).toBe(path);
      await user.keyboard('{Escape}');
      await waitFor(() => expect(panel).not.toBeVisible());
    }
    expect(note).toBeInTheDocument();
    expect(note).toHaveValue('Not saved yet');
  });

  it('is not there for players and for unknown sessions', async () => {
    openRun({ viewerCanEdit: false });

    expect(await screen.findByText('This does not exist or you have no access')).toBeInTheDocument();
  });
});

describe('SessionRunPage, live notes', () => {
  const noNotes = () => {
    expect(screen.queryByRole('button', { name: 'Live notes' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Notes of this session' })).not.toBeInTheDocument();
  };
  const selectionOf = async () => {
    const { from, to } = markdownEditorView(await notesField()).state.selection.main;
    return [from, to];
  };

  it('is not offered on other pages, also not by its address', async () => {
    const { router } = openRun();
    await current('The gate');
    await act(() => router.navigate('/campaigns/campaign-1?tool=notes'));

    await screen.findByRole('button', { name: 'Details' });
    await waitFor(noNotes);
    expect(screen.queryByRole('complementary', { name: /^Tool:/ })).not.toBeInTheDocument();
    expect(fireEvent.keyDown(document.body, { key: 'j', ctrlKey: true })).toBe(true);
  });

  it('is not offered to players', async () => {
    openRun({ viewerCanEdit: false }, {}, { search: '?tool=notes' });

    await screen.findByText('This does not exist or you have no access');
    noNotes();
  });

  it('is reachable from the encounter tab and shows no violations', async () => {
    const { user, container } = openRun({}, { notes: 'Late' });
    await current('The gate');
    await openInitiative();

    expect(await openNotes(user)).toHaveTextContent('Late');
    expect(await railButton('Live notes')).toHaveAttribute('aria-keyshortcuts', 'Control+J');
    await expectNoAxeViolations(container);
  });

  it('opens again after a reload, whatever the notes column of before was set to', async () => {
    window.localStorage.setItem('dm-tool-session-notes', 'hidden');
    openRun({}, { notes: 'Late' }, { search: '?tool=notes' });

    expect(await notesField()).toHaveTextContent('Late');
  });

  it('closes when the page is left and does not open again on the way back', async () => {
    const { user, router } = openRun();
    await openNotes(user);

    await act(() => router.navigate('/campaigns/campaign-1'));
    await waitFor(() => expect(screen.queryByRole('complementary', { name: /^Tool:/ })).not.toBeInTheDocument());
    expect(router.state.location.search).toBe('');
    await act(() => router.navigate(path));

    await current('The gate');
    await railButton('Live notes');
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });

  it('stays open on the run of another session', async () => {
    const sessions = ['session-1', 'session-2'].map((id) =>
      sessionFixture({ id, run: sessionRunFixture({ notes: `Notes of ${id}` }) }),
    );
    const { user, router } = openRun({ sessions });
    await openNotes(user);

    await act(() => router.navigate(path.replace('session-1', 'session-2') + '?tool=notes'));
    await waitFor(async () => expect(await notesField()).toHaveTextContent('Notes of session-2'));
    await act(() => router.navigate(path));
    await waitFor(async () => expect(await notesField()).toHaveTextContent('Notes of session-1'));
  });

  it('keeps the text and the cursor beside another tool and after closing', async () => {
    const { user } = openRun({}, { notes: 'Ask about the keys.' });
    const notes = await openNotes(user);
    act(() => markdownEditorView(notes).dispatch({ selection: { anchor: 4, head: 9 } }));

    await user.click(await railButton('Details'));
    await screen.findByText('Nothing chosen yet');
    await user.click(await railButton('Live notes'));
    expect(await selectionOf()).toEqual([4, 9]);

    await user.click(await railButton('Live notes'));
    await waitFor(() => expect(screen.queryByRole('complementary')).not.toBeInTheDocument());
    await user.click(await railButton('Live notes'));
    expect(await notesField()).toHaveTextContent('Ask about the keys.');
    expect(await selectionOf()).toEqual([4, 9]);
  });

  it('keeps the cursor when the save ends while the panel is closed', async () => {
    const { user, calls, hold } = openRun({}, { notes: 'The miller about the keys.' });
    const release = hold('useChangeSessionNotesMutation');
    const notes = await openNotes(user);
    act(() =>
      markdownEditorView(notes).dispatch({
        changes: { from: 10, insert: ' lied' },
        selection: { anchor: 15 },
        userEvent: 'input.type',
      }),
    );

    await user.click(await railButton('Live notes'));
    await waitFor(() => expect(screen.queryByRole('complementary')).not.toBeInTheDocument());
    await act(async () => release());
    await waitFor(() => expect(calls).toHaveLength(1));

    expect(await openNotes(user)).toHaveTextContent('The miller lied about the keys.');
    expect(await selectionOf()).toEqual([15, 15]);
    expect(notesStatus()).toHaveTextContent('Saved');
  });

  it.each(['Details', 'Live notes'])('saves what was typed when %s is pressed right after', async (button) => {
    const { user, calls } = openRun();
    typeInMarkdownEditor(await openNotes(user), 'A deal');

    await user.click(await railButton(button));

    await waitFor(() => expect(lastInput(calls, 'changeSessionNotes')?.notes).toBe('A deal'), { timeout: 3_000 });
  });

  it('keeps notes that failed to save after the page was left and sends them again on return', async () => {
    const { user, router, calls, failures, hold, hasUnsavedInput } = openRun();
    const release = hold('useChangeSessionNotesMutation');
    typeInMarkdownEditor(await openNotes(user), 'A deal');
    failures.set('changeSessionNotes', 'No connection');

    await act(() => router.navigate('/campaigns/campaign-1'));
    await act(async () => release());
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(hasUnsavedInput()).toBe(true);

    await act(() => router.navigate(path));
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(await openNotes(user)).toHaveTextContent('A deal');
    await waitFor(() => expect(notesStatus()).toHaveTextContent('Not saved'));

    failures.clear();
    await openInitiative();
    await waitFor(() => expect(notesStatus()).toHaveTextContent('Saved'));
    expect(calls.at(-1)).toEqual(calls[0]);
    expect(hasUnsavedInput()).toBe(false);
  });

  it('opens with Ctrl J and the cursor in the field, also from another field and from the preview', async () => {
    const { user } = openRun();
    await current('The gate');
    const improvised = screen.getByRole('textbox', { name: 'Improvised…' });

    await user.click(improvised);
    await user.keyboard('{Control>}j{/Control}');
    await waitFor(async () => expect(await notesField()).toHaveFocus());

    await user.click(within(notesPanel()).getByRole('radio', { name: 'Preview' }));
    await user.click(improvised);
    await user.keyboard('{Control>}j{/Control}');
    const notes = await notesField();
    await waitFor(() => expect(notes).toHaveFocus());
    expect(notes).toBeVisible();
  });

  it('opens with Ctrl J from the search of an open popover', async () => {
    const { user } = openRun();
    await current('The gate');
    await user.click(screen.getByRole('button', { name: 'Other scene' }));
    expect(await screen.findByPlaceholderText('Search scenes')).toHaveFocus();

    await user.keyboard('{Control>}j{/Control}');

    await waitFor(async () => expect(await notesField()).toHaveFocus());
  });

  it('leaves Ctrl J to a terminal, and opens nothing over a dialog', async () => {
    const { user } = openRun();
    await current('The gate');
    const terminal = document.body.appendChild(document.createElement('div'));
    terminal.setAttribute('data-keeps-escape', '');

    expect(fireEvent.keyDown(terminal, { key: 'j', ctrlKey: true })).toBe(true);
    terminal.remove();
    await user.keyboard('{Control>}p{/Control}');
    const bar = await screen.findByRole('dialog', { name: 'Command bar' });
    expect(fireEvent.keyDown(bar, { key: 'j', ctrlKey: true })).toBe(false);

    expect(screen.queryByRole('textbox', { name: 'Notes of this session' })).not.toBeInTheDocument();
  });

  it('opens from the command bar, which names the shortcut', async () => {
    const { user } = openRun();
    await current('The gate');

    await user.keyboard('{Control>}p{/Control}');
    await user.type(await screen.findByRole('combobox'), 'Open tool: Live notes');
    const option = await screen.findByRole('option', { name: /Open tool: Live notes/ });
    expect(option).toHaveTextContent('Ctrl J');
    await user.click(option);

    await waitFor(async () => expect(await notesField()).toHaveFocus());
  });
});

describe('SessionRunPage, NPCs of the scene', () => {
  const person = (id: string, name: string, role: string) =>
    articleFixture({ id, name, role, category: 'PERSON', isCampaignArticle: true });
  const people = [person('bram', 'Bram', 'Cook'), person('mira', 'Mira', 'Fence'), person('oda', 'Oda', 'Scribe')];
  const bramHere = assignedNpcFixture('bram', 'Bram', 'gate', 'The gate');
  const miraFromPlot = assignedNpcFixture('mira', 'Mira', 'heist', 'The heist');
  const cast = () => [{ ...gate, assignedNpcs: [bramHere, miraFromPlot] }];
  const odaTonight = { __typename: 'SessionNpc', sceneId: 'gate', npcId: 'oda', name: 'Oda' } as const;

  function openGate({ assigned = false, run = {} }: { assigned?: boolean; run?: Record<string, unknown> } = {}) {
    const app = openRun({}, run, { people });
    if (assigned) {
      app.articles[0]!.assignedNpcs = cast()[0]!.assignedNpcs;
    }
    return app;
  }

  const npcs = async () => {
    const block = await screen.findByRole('region', { name: 'NPCs' });
    await within(block).findByRole('button', { name: 'Add an NPC' });
    return block;
  };
  const rows = async () =>
    within(await npcs())
      .queryAllByRole('listitem')
      .map(({ textContent }) => textContent);
  const openForm = async (user: UserEvent) => {
    const add = within(await npcs()).getByRole('button', { name: 'Add an NPC' });
    if (add.getAttribute('aria-expanded') !== 'true') {
      await user.click(add);
    }
  };
  const pick = async (user: UserEvent, name: RegExp) => {
    await openForm(user);
    await user.click(within(await npcs()).getByRole('button', { name: 'NPC' }));
    await user.click(await screen.findByRole('option', { name }));
  };
  const options = async (user: UserEvent) => {
    await openForm(user);
    await user.click(within(await npcs()).getByRole('button', { name: 'NPC' }));
    await screen.findByPlaceholderText('Search NPCs');
    const names = screen.queryAllByRole('option').map(({ textContent }) => textContent);
    await user.keyboard('{Escape}');
    return names;
  };

  it('shows one row for each NPC with its role and where it comes from', async () => {
    const { container, user } = openGate({ assigned: true, run: { npcs: [odaTonight] } });

    await waitFor(async () =>
      expect(await rows()).toEqual([
        'BramCook',
        'MiraFenceFrom The heist',
        'OdaScribeOnly this session',
        'Captain Vex',
      ]),
    );
    const block = await npcs();
    expect(within(block).getByRole('link', { name: 'Bram' })).toBeInTheDocument();
    expect(within(block).getByRole('button', { name: 'Remove Bram from this scene' })).toBeInTheDocument();
    expect(within(block).getByRole('button', { name: 'Remove Oda from this session' })).toBeInTheDocument();
    expect(within(block).queryByRole('button', { name: /Remove (Mira|Captain Vex)/ })).not.toBeInTheDocument();
    expect(within(block).queryByRole('radio')).not.toBeInTheDocument();
    await openForm(user);
    expect(within(block).getByRole('radio', { name: 'This session' })).toBeChecked();
    await expectNoAxeViolations(container);
  });

  it('adds an NPC for this session to a scene without text, before the session has anything saved', async () => {
    const { user, calls, sceneNpcCalls } = openRun(
      { sessions: [sessionFixture({ plan: sessionPlanFixture({ startScene: sceneRef(vault) }), run: null })] },
      {},
      { people },
    );

    await within(await npcs()).findByRole('button', { name: 'Add an NPC' });
    expect(within(await npcs()).queryByRole('list')).not.toBeInTheDocument();
    expect(screen.getByText('This scene has no text yet.')).toBeInTheDocument();
    await pick(user, /Bram.*Cook/);

    await waitFor(async () => expect(await rows()).toEqual(['BramCookOnly this session']));
    expect(lastInput(calls, 'setSessionNpc')).toEqual({
      id: 'session-1',
      sceneId: 'vault',
      npcId: 'bram',
      isPresent: true,
    });
    expect(sceneNpcCalls).toEqual([]);
    expect(await openNotes(user)).toHaveTextContent('');
  });

  it('adds an NPC for good, also one that was there for this session only', async () => {
    const { user, sceneNpcCalls, calls } = openGate({ assigned: true, run: { npcs: [odaTonight] } });
    await waitFor(async () => expect(await rows()).toHaveLength(4));
    expect(await options(user)).toEqual([]);

    await openForm(user);
    await user.click(within(await npcs()).getByRole('radio', { name: 'Always in this scene' }));
    expect(await options(user)).toEqual(['Captain Vex', 'Oda Scribe']);
    await pick(user, /Oda/);

    await waitFor(async () =>
      expect(await rows()).toEqual(['BramCook', 'MiraFenceFrom The heist', 'OdaScribe', 'Captain Vex']),
    );
    expect(sceneNpcCalls).toEqual([{ id: 'gate', npcId: 'oda', isAssigned: true }]);
    expect(calls.filter(({ name }) => name === 'setSessionNpc')).toEqual([]);
  });

  it('removes an NPC of the session and one of the scene at once, each with undo', async () => {
    const { user, calls, sceneNpcCalls } = openGate({ assigned: true, run: { npcs: [odaTonight] } });
    await waitFor(async () => expect(await rows()).toHaveLength(4));

    await user.click(within(await npcs()).getByRole('button', { name: 'Remove Oda from this session' }));
    await waitFor(async () => expect(await rows()).toHaveLength(3));
    await waitFor(async () =>
      expect(
        within(await npcs())
          .getByText('Captain Vex')
          .closest('li'),
      ).toHaveFocus(),
    );
    await user.click(await undo('Removed Oda from this session'));
    await waitFor(async () => expect(await rows()).toContain('OdaScribeOnly this session'));

    await user.click(within(await npcs()).getByRole('button', { name: 'Remove Bram from this scene' }));
    await waitFor(async () => expect(await rows()).not.toContain('BramCook'));
    await user.click(await undo('Removed Bram from this scene'));
    await waitFor(async () => expect(await rows()).toContain('BramCook'));

    expect(calls.filter(({ name }) => name === 'setSessionNpc').map(({ input }) => input.isPresent)).toEqual([
      false,
      true,
    ]);
    expect(sceneNpcCalls.map(({ isAssigned }) => isAssigned)).toEqual([false, true]);
  });

  it('keeps an NPC of the text in the list when it is taken out of the scene, with the focus on it', async () => {
    const { user, articles } = openRun();
    articles[0]!.assignedNpcs = [assignedNpcFixture('vex', 'Captain Vex', 'gate', 'The gate')];

    await user.click(await screen.findByRole('button', { name: 'Remove Captain Vex from this scene' }));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Remove Captain Vex from this scene' })).not.toBeInTheDocument(),
    );
    expect(await rows()).toEqual(['Captain Vex']);
    await waitFor(async () => expect(within(await npcs()).getByRole('listitem')).toHaveFocus());
  });

  it('never replaces the notes or the path when an NPC is added', async () => {
    const { user, campaign } = openGate({ run: { notes: 'Ask about the keys.' } });
    await npcs();
    await openNotes(user);
    campaign.sessions[0]!.run = sessionRunFixture({ notes: 'Changed somewhere else.' });

    await pick(user, /Bram/);
    await waitFor(async () => expect(await rows()).toContain('BramCookOnly this session'));

    expect(await notesField()).toHaveTextContent('Ask about the keys.');
  });

  it('says when an NPC could not be added', async () => {
    const { user, failures, sceneNpcFailures } = openGate();
    failures.set('setSessionNpc', 'This NPC does not exist any more.');
    sceneNpcFailures.push('This scene holds as many NPCs as it can.');

    await pick(user, /Bram/);
    expect(await screen.findByText('This NPC does not exist any more.')).toBeInTheDocument();
    await openForm(user);
    await user.click(within(await npcs()).getByRole('radio', { name: 'Always in this scene' }));
    await pick(user, /Bram/);
    expect(await screen.findByText('This scene holds as many NPCs as it can.')).toBeInTheDocument();
    expect(await rows()).toEqual(['Captain Vex']);
    // Toasts outlive the test that raised them
    for (const button of screen.getAllByRole('button', { name: 'Dismiss' })) {
      await user.click(button);
    }
  });

  it('shows an encounter in each of its scenes', async () => {
    const scenes = [encounterSceneFixture('vault', 'The vault'), encounterSceneFixture('gate', 'The gate')];
    const { user } = openRun({ encounters: [encounterFixture({ scenes })] });

    await current('The gate');
    expect(within(await screen.findByRole('region', { name: 'Encounters' })).getByText(/Ambush/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /The vault\s*if they pay/ }));
    await current('The vault');
    expect(within(await screen.findByRole('region', { name: 'Encounters' })).getByText(/Ambush/)).toBeInTheDocument();
    await openInitiative();
    await user.click(await screen.findByRole('button', { name: 'Encounter' }));
    expect(await screen.findByRole('group', { name: 'In this scene' })).toHaveTextContent('Ambush at the docks');
  });
});

describe('SessionRunPage, side columns', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const headings = () => screen.getAllByRole('heading', { level: 2 }).map(({ textContent }) => textContent);
  const inOrder = async (width: number) => {
    const size = stubElementWidth(width);
    const app = openRun();
    await current('The gate');
    await screen.findByRole('region', { name: 'Characters' });
    return { ...app, size };
  };
  const wide = ['NPCs', 'Characters', 'Where from', 'The gate', 'Encounters', 'Where to'];
  const narrow = ['The gate', 'NPCs', 'Characters', 'Encounters', 'Where to', 'Where from'];

  it('keeps the visible order in the document, beside the scene and below it', async () => {
    const { size } = await inOrder(1200);
    expect(headings()).toEqual(wide);

    size.resize(800);
    expect(headings()).toEqual(narrow);

    size.resize(1200);
    expect(headings()).toEqual(wide);
  });

  it('keeps the typed note, the open form and the focus when the width changes', async () => {
    const { size, user } = await inOrder(1200);
    const note = screen.getByRole('textbox', { name: 'Improvised…' });
    await user.type(note, 'A bribe');
    await user.click(within(region('NPCs')).getByRole('button', { name: 'Add an NPC' }));
    const form = within(region('NPCs')).getByRole('radiogroup', { name: 'How long the NPC stays' });
    const link = within(region('NPCs')).getByRole('link', { name: 'Captain Vex' });
    act(() => link.focus());

    for (const width of [800, 1200]) {
      size.resize(width);

      expect(screen.getByRole('textbox', { name: 'Improvised…' })).toBe(note);
      expect(note).toHaveValue('A bribe');
      expect(within(region('NPCs')).getByRole('radiogroup', { name: 'How long the NPC stays' })).toBe(form);
      expect(within(region('NPCs')).getByRole('link', { name: 'Captain Vex' })).toBe(link);
      expect(link).toHaveFocus();
    }
  });

  it('lists who is here and opens a character beside the scene', async () => {
    const characters = [
      characterFixture({ name: 'Aria', status: 'ACTIVE' }),
      characterFixture({ id: 'character-2', name: 'Bram', status: 'ACTIVE' }),
      characterFixture({ id: 'character-3', name: 'Dorn', status: 'ACTIVE', owner: null, isCompanion: true }),
    ];
    const { user } = openRun({ characters }, { absentCharacterIds: ['character-2'] });
    await current('The gate');

    const here = await screen.findByRole('region', { name: 'Characters' });
    expect(
      within(here)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent),
    ).toEqual([expect.stringMatching(/^AriaPlayed by /), 'DornAccompanies the group']);
    await user.click(within(here).getByRole('link', { name: 'Aria' }));

    await findDetails('Aria');
    expect(screen.getByRole('heading', { level: 2, name: 'The gate' })).toBeInTheDocument();
  });

  it('shows the encounters of the session without a scene, and no empty lists', async () => {
    openRun({
      characters: [],
      sessions: [sessionFixture({ plan: sessionPlanFixture(), run: sessionRunFixture() })],
      encounters: [encounterFixture({ session: { __typename: 'Session', sessionId: 'session-1', title: 'One' } })],
    });
    await current('No scene yet');

    expect(
      within(await screen.findByRole('region', { name: 'More encounters of this session' })).getByText(/Ambush/),
    ).toBeInTheDocument();
    for (const name of ['NPCs', 'Characters', 'Encounters']) {
      expect(screen.queryByRole('region', { name })).not.toBeInTheDocument();
    }
  });

  it('leaves the text about its NPCs in the scene', async () => {
    const { articles } = openRun();
    articles[0]!.content = `${gate.content}\n\n## NPCs\nThe winch crew is tired.`;
    await current('The gate');

    const text = await screen.findByRole('region', { name: 'About the NPCs' });
    expect(within(text).getByText('The winch crew is tired.')).toBeInTheDocument();
    expect(within(region('NPCs')).queryByText('The winch crew is tired.')).not.toBeInTheDocument();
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
    await runInitiative(app.user);
    expect(app.router.state.location.pathname).toBe(path);
    await app.user.click(await screen.findByRole('button', { name: 'Start the fight' }));
    await screen.findByRole('list', { name: 'Order of initiative' });

    return app;
  }

  it('keeps the session when the rules fail to load and tries again in the tab', async () => {
    const silence = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { user, failQuery, container } = openRun();
    const recover = failQuery('usePluginSourceQuery');

    await runInitiative(user);
    expect(await screen.findByText('The rule system could not be loaded')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Scene' })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    recover();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Start the fight' })).toBeInTheDocument();
    silence.mockRestore();
  });

  it('runs a fight without a rule system plugin', async () => {
    const { user } = openRun({ rulePlugin: null });

    await runInitiative(user);

    expect(await screen.findByRole('button', { name: 'Start the fight' })).toBeInTheDocument();
  });

  it('keeps a fight usable and says when the client needs an update', async () => {
    const { user } = openRun({ rulePlugin: null, rulePluginNeedsClientUpdate: true });

    await runInitiative(user);

    expect(await screen.findByText('Reload the page to use this rule system')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start the fight' })).toBeInTheDocument();
  });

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

  it('goes to the next turn through the command bar and steps back with undo', async () => {
    const { user } = await startFight();
    await user.click(screen.getByRole('button', { name: 'Start round 1' }));
    const turn = () => screen.getByText(/^Round \d/, { selector: '[role="status"]' }).textContent;
    const first = turn();

    await user.keyboard('{Control>}{Shift>}P{/Shift}{/Control}');
    await screen.findByRole('dialog', { name: 'Command bar' });
    await user.keyboard('next turn');
    await user.click(await screen.findByRole('option', { name: 'Next turn' }));
    await waitFor(() => expect(turn()).not.toBe(first));

    await user.click(await undo(turn()!));
    await waitFor(() => expect(turn()).toBe(first));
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
    const overview = await screen.findByRole('dialog', { name: 'Conditions of Harbour Guard 1' });
    await user.click((await within(overview).findAllByRole('button', { pressed: false }))[0]!);
    await user.keyboard('{Escape}');
    expect(guard.getByRole('list', { name: 'Conditions of Harbour Guard 1' })).toBeInTheDocument();
    await waitFor(() => {
      const [first, second] = fightersOf(calls);
      expect(first).toMatchObject({ damage: 6, conditions: [{ level: 1 }] });
      expect(second).toMatchObject({ damage: 0, conditions: [] });
    });
  });

  it('opens the description of a condition that is only in the pack', async () => {
    const { user } = await startFight();
    const guard = within(await screen.findByRole('listitem', { name: 'Harbour Guard 1' }));

    await user.click(guard.getByRole('button', { name: 'Add a condition' }));
    const overview = await screen.findByRole('dialog', { name: 'Conditions of Harbour Guard 1' });
    await user.click(await within(overview).findByRole('button', { name: 'Blinded' }));
    await user.keyboard('{Escape}');
    clickOutsideAct(guard.getByRole('button', { name: 'Details of Blinded' }));

    const details = await findDetails('Blinded');
    expect(within(details).queryByText('Entry not found')).not.toBeInTheDocument();
  });

  it.each(['Captain Vex', 'Aria'])('opens %s from the order of initiative beside the fight', async (name) => {
    const { user, router } = await startFight();
    const rows = await screen.findAllByRole('listitem', { name });
    const fighter = within(rows.find((row) => row.id.startsWith('fighter-'))!);

    await act(() => user.click(fighter.getByRole('link', { name })));

    await findDetails(name);
    expect(router.state.location.pathname).toBe(path);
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

  it.each([
    ['a monster', 'Harbour Guard 1', 10],
    ['an NPC', 'Captain Vex', 10],
    ['a character', 'Aria', 28],
  ])('gives, changes and removes temporary hit points of %s', async (_, name, max) => {
    const { user } = await startFight();
    const rows = await screen.findAllByRole('listitem', { name });
    const fighter = within(rows.find((row) => row.id.startsWith('fighter-'))!);
    const bar = await fighter.findByRole('progressbar');
    const amount = () => fighter.getByRole('spinbutton', { name: `Damage or healing for ${name}` });
    const enter = async (points: string, action: string) => {
      await user.clear(amount());
      await user.type(amount(), points);
      await user.click(fighter.getByRole('button', { name: `${action} ${name}` }));
    };
    const remove = () => fighter.queryByRole('button', { name: `Remove the temporary hit points of ${name}` });

    await enter('5', 'Set temporary hit points of');
    expect(bar).toHaveAttribute('aria-valuetext', `${max} of ${max}, 5 temporary`);

    await enter('3', 'Set temporary hit points of');
    const choice = within(fighter.getByRole('group', { name: `Temporary hit points of ${name}` }));
    expect(choice.getByRole('button', { name: `Use 5 for ${name}` })).toHaveFocus();
    await user.click(choice.getByRole('button', { name: `Use 3 for ${name}` }));
    expect(bar).toHaveAttribute('aria-valuetext', `${max} of ${max}, 3 temporary`);
    expect(amount()).toHaveFocus();

    await enter('4', 'Damage');
    expect(bar).toHaveAttribute('aria-valuetext', `${max - 1} of ${max}`);
    expect(remove()).not.toBeInTheDocument();
    await enter('6', 'Set temporary hit points of');
    await enter('1', 'Heal');
    expect(bar).toHaveAttribute('aria-valuetext', `${max} of ${max}, 6 temporary`);

    await user.click(remove()!);
    expect(bar).toHaveAttribute('aria-valuetext', `${max} of ${max}`);
    expect(amount()).toHaveFocus();
  });

  it('saves the temporary hit points of a monster in the fight', async () => {
    const { user, calls } = await startFight();

    await user.type(screen.getByRole('spinbutton', { name: 'Damage or healing for Harbour Guard 1' }), '5');
    await user.click(screen.getByRole('button', { name: 'Set temporary hit points of Harbour Guard 1' }));

    await waitFor(() => expect(fightersOf(calls)[0]).toMatchObject({ damage: 0, temporaryHitPoints: 5 }));
    expect(fightersOf(calls)[1]).toMatchObject({ temporaryHitPoints: 0 });
  });

  it('keeps higher temporary hit points that a player got on the sheet meanwhile', async () => {
    const { user, characterCalls, characters } = await startFight();
    const aria = within(await screen.findByRole('list', { name: 'Fighters of Aria' }));
    const bar = await aria.findByRole('progressbar');
    characters[0] = { ...characters[0]!, play: JSON.stringify({ values: { 'hitPoints.temp': 9 } }) };

    await user.type(aria.getByRole('spinbutton', { name: 'Damage or healing for Aria' }), '4');
    await user.click(aria.getByRole('button', { name: 'Set temporary hit points of Aria' }));

    await waitFor(() =>
      expect(characterCalls.map(({ input }) => JSON.parse(input.patch!) as CharacterPlay)).toEqual([
        { used: { hitPoints: null }, values: { 'hitPoints.temp': 9 } },
      ]),
    );
    await waitFor(() => expect(bar).toHaveAttribute('aria-valuetext', '28 of 28, 9 temporary'));
  });

  it('changes a monster on the fight that is saved, not on the one that is shown', async () => {
    const { user, calls, campaign, failQuery } = await startFight();
    const guard = within(await screen.findByRole('listitem', { name: 'Harbour Guard 1' }));
    const [session] = campaign.sessions;
    const [fight] = session!.run!.fights;
    const fighters = fight!.fighters.map((fighter) =>
      fighter.fighterId === 'combatant-1-1' ? { ...fighter, damage: 2, temporaryHitPoints: 4 } : fighter,
    );
    campaign.sessions = [{ ...session!, run: { ...session!.run!, fights: [{ ...fight!, fighters }] } }];
    const damage = async (points: string) => {
      await user.type(guard.getByRole('spinbutton', { name: 'Damage or healing for Harbour Guard 1' }), points);
      await user.click(guard.getByRole('button', { name: 'Damage Harbour Guard 1' }));
    };

    await damage('5');
    await waitFor(() => expect(fightersOf(calls)[0]).toMatchObject({ damage: 3, temporaryHitPoints: 0 }));
    await waitFor(() => expect(guard.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '7 of 10'));

    const before = calls.length;
    failQuery('useSessionFightsQuery');
    await damage('1');
    expect(await screen.findByText('That did not work')).toBeInTheDocument();
    expect(guard.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '7 of 10');
    expect(calls).toHaveLength(before);

    // Toasts outlive the test that raised them
    for (const button of screen.getAllByRole('button', { name: 'Dismiss' })) {
      await user.click(button);
    }
  });

  it('shows temporary hit points of a fighter without a known maximum as text', async () => {
    const { user, calls } = await startFight();
    const guard = within(await screen.findByRole('listitem', { name: 'Harbour Guard 1' }));
    const amount = () => guard.getByRole('spinbutton', { name: 'Damage or healing for Harbour Guard 1' });
    await user.click(guard.getByRole('button', { name: 'Change the maximum of Harbour Guard 1' }));
    await user.clear(guard.getByRole('spinbutton', { name: 'Maximum hit points of Harbour Guard 1' }));
    await user.click(guard.getByRole('button', { name: 'Set the maximum of Harbour Guard 1' }));

    await user.type(amount(), '5');
    await user.click(guard.getByRole('button', { name: 'Set temporary hit points of Harbour Guard 1' }));
    expect(guard.getByText('0 damage taken, 5 temporary')).toBeInTheDocument();
    await user.type(amount(), '7');
    await user.click(guard.getByRole('button', { name: 'Damage Harbour Guard 1' }));
    expect(guard.getByText('2 damage taken')).toBeInTheDocument();
    await user.type(amount(), '8');
    await user.click(guard.getByRole('button', { name: 'Set temporary hit points of Harbour Guard 1' }));
    await user.click(guard.getByRole('button', { name: 'Remove the temporary hit points of Harbour Guard 1' }));

    expect(guard.getByText('2 damage taken')).toBeInTheDocument();
    expect(amount()).toHaveFocus();
    await waitFor(() => expect(fightersOf(calls)[0]).toMatchObject({ damage: 2, temporaryHitPoints: 0 }));
  });

  it.each([
    ['tab', { encounter: 'encounter-1' }],
    ['encounter', { encounter: 'encounter-2' }],
  ])('keeps a change that is still saving when the %s changes', async (kind, { encounter }) => {
    const { user, calls, hold, router } = await startFight({
      prepare: (campaign) => {
        campaign.encounters = [...campaign.encounters, encounterFixture({ id: 'encounter-2', title: 'The old mill' })];
      },
    });
    await user.click(screen.getByRole('button', { name: 'Start round 1' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'End fight' })).toBeEnabled());
    const release = hold('useChangeSessionFightMutation');
    const guard = () => within(screen.getByRole('listitem', { name: 'Harbour Guard 1' }));
    const before = calls.length;

    await user.type(guard().getByRole('spinbutton', { name: 'Damage or healing for Harbour Guard 1' }), '7');
    await user.click(guard().getByRole('button', { name: 'Damage Harbour Guard 1' }));
    await act(() => router.navigate(`${path}?tab=${kind === 'tab' ? 'scene' : 'initiative'}&encounter=${encounter}`));
    expect(screen.queryByRole('list', { name: 'Order of initiative' })).not.toBeInTheDocument();
    await act(() => router.navigate(`${path}?tab=initiative&encounter=encounter-1`));

    expect(guard().getByRole('progressbar')).toHaveAttribute('aria-valuetext', '3 of 10');
    expect(screen.getByRole('button', { name: 'End fight' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Next turn' }));
    const turn = screen.getByText(/^Round \d/).textContent;
    expect(calls).toHaveLength(before);
    release();

    await waitFor(() => expect(screen.getByRole('button', { name: 'End fight' })).toBeEnabled());
    expect(calls).toHaveLength(before + 2);
    const [first, last] = calls.slice(before).map(({ input }) => input);
    expect(last!.activeFighterId).not.toBe(first!.activeFighterId);
    expect(fightersOf(calls)[0]).toMatchObject({ fighterId: 'combatant-1-1', damage: 7 });
    expect(guard().getByRole('progressbar')).toHaveAttribute('aria-valuetext', '3 of 10');
    expect(screen.getByText(/^Round \d/)).toHaveTextContent(turn!);
  });

  const damageAria = async (user: ReturnType<typeof userEvent.setup>, points: string) => {
    await user.type(screen.getByRole('spinbutton', { name: 'Damage or healing for Aria' }), points);
    await user.click(screen.getByRole('button', { name: 'Damage Aria' }));
  };
  const patchesOf = (calls: { input: { patch?: string } }[]) =>
    calls.map(({ input }) => (JSON.parse(input.patch!) as CharacterPlay).used?.hitPoints);
  const ariaBar = async () => {
    const fighters = within(await screen.findByRole('list', { name: 'Fighters of Aria' }));
    return fighters.findByRole('progressbar');
  };

  it('applies damage to hit points a player changed on the sheet meanwhile', async () => {
    const { user, characterCalls, characters } = await startFight({ play: { used: { hitPoints: 20 } } });
    expect(await ariaBar()).toHaveAttribute('aria-valuetext', '8 of 28');
    characters[0] = { ...characters[0]!, play: JSON.stringify({ used: { hitPoints: 10 } }) };

    await damageAria(user, '5');

    await waitFor(() => expect(patchesOf(characterCalls)).toEqual([15]));
    await waitFor(async () => expect(await ariaBar()).toHaveAttribute('aria-valuetext', '13 of 28'));
  });

  it('adds up quick changes of a character, also across a tab switch', async () => {
    const { user, characterCalls, hold, router } = await startFight();
    await ariaBar();
    const release = hold('useChangeCharacterPlayMutation');

    await damageAria(user, '5');
    await damageAria(user, '4');
    expect(await ariaBar()).toHaveAttribute('aria-valuetext', '19 of 28');
    await act(() => router.navigate(`${path}?tab=scene`));
    await act(() => router.navigate(`${path}?tab=initiative&encounter=encounter-1`));
    await ariaBar();
    await damageAria(user, '3');
    release();

    await waitFor(() => expect(patchesOf(characterCalls)).toEqual([5, 9, 12]));
    await waitFor(async () => expect(await ariaBar()).toHaveAttribute('aria-valuetext', '16 of 28'));
  });

  it('saves nothing when the current hit points cannot be loaded', async () => {
    const { user, characterCalls, failQuery } = await startFight({ play: { used: { hitPoints: 3 } } });
    await ariaBar();
    failQuery('useCharacterPlayQuery');

    await damageAria(user, '5');

    expect(await screen.findByText('That did not work')).toBeInTheDocument();
    expect(await ariaBar()).toHaveAttribute('aria-valuetext', '25 of 28');
    expect(characterCalls).toEqual([]);
  });

  it.each(['Enter', 'the button'])('keeps the damage until a new maximum is confirmed with %s', async (way) => {
    const { user, calls } = await startFight();
    const guard = within(await screen.findByRole('listitem', { name: 'Harbour Guard 1' }));
    const edit = () => guard.getByRole('button', { name: 'Change the maximum of Harbour Guard 1' });
    const maximum = () => guard.getByRole('spinbutton', { name: 'Maximum hit points of Harbour Guard 1' });
    await user.click(edit());
    await user.clear(maximum());
    await user.click(guard.getByRole('button', { name: 'Set the maximum of Harbour Guard 1' }));
    await user.type(guard.getByRole('spinbutton', { name: 'Damage or healing for Harbour Guard 1' }), '12');
    await user.click(guard.getByRole('button', { name: 'Damage Harbour Guard 1' }));
    expect(guard.getByText('12 damage taken')).toBeInTheDocument();
    await waitFor(() => expect(fightersOf(calls)[0]).toMatchObject({ damage: 12, maximumHitPoints: null }));
    const before = calls.length;

    await user.click(maximum());
    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}');
    expect(maximum()).toHaveAttribute('aria-valuenow', '3');
    expect(guard.getByText('12 damage taken')).toBeInTheDocument();
    expect(guard.queryByText('Down')).not.toBeInTheDocument();
    expect(calls).toHaveLength(before);

    await user.clear(maximum());
    await user.type(maximum(), way === 'Enter' ? '30{Enter}' : '30');
    if (way !== 'Enter') {
      await user.click(guard.getByRole('button', { name: 'Set the maximum of Harbour Guard 1' }));
    }
    expect(guard.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '18 of 30');
    expect(guard.getByRole('spinbutton', { name: 'Damage or healing for Harbour Guard 1' })).toHaveFocus();
    expect(guard.queryByRole('spinbutton', { name: 'Maximum hit points of Harbour Guard 1' })).not.toBeInTheDocument();
    await waitFor(() => expect(fightersOf(calls)[0]).toMatchObject({ damage: 12, maximumHitPoints: 30 }));
  });

  it.each([
    ['gives the turn back', false, 'Round 1 · Harbour Guard'],
    ['keeps a later turn', true, 'Round 2 · Aria'],
  ])('%s when taking out is undone', async (_, goesOn, expected) => {
    const { user, calls } = await startFight();
    for (const [name, initiative] of [
      ['Captain Vex', 20],
      ['Aria', 15],
      ['Harbour Guard', 10],
    ]) {
      await user.type(screen.getByRole('spinbutton', { name: `Initiative of ${name}` }), `${initiative}{Enter}`);
    }
    await user.click(screen.getByRole('button', { name: 'Take Harbour Guard 2 out of the fight' }));
    await user.click(screen.getByRole('button', { name: 'Start round 1' }));
    const next = screen.getByRole('button', { name: 'Next turn' });
    await user.click(next);
    await user.click(next);
    const status = screen.getByText('Round 1 · Harbour Guard');

    await user.click(screen.getByRole('button', { name: 'Take Harbour Guard 1 out of the fight' }));
    expect(status).toHaveTextContent('Round 2 · Captain Vex');
    if (goesOn) {
      await user.click(next);
    }
    await user.click(await undo('Harbour Guard 1 is out of the fight'));

    expect(status).toHaveTextContent(expected);
    await waitFor(() =>
      expect(fightersOf(calls).map(({ fighterId, isOut }) => [fighterId, isOut])).toContainEqual([
        'combatant-1-1',
        false,
      ]),
    );
  });

  it('takes a fighter out with undo', async () => {
    const { user, calls } = await startFight();

    await user.click(screen.getByRole('button', { name: 'Take Captain Vex out of the fight' }));
    expect(screen.getByText('Out of the fight')).toBeInTheDocument();
    await waitFor(() => expect(fightersOf(calls).filter(({ isOut }) => isOut)).toHaveLength(1));
    await user.click(await undo('Captain Vex is out of the fight'));
    expect(screen.queryByText('Out of the fight')).not.toBeInTheDocument();
    await waitFor(() => expect(fightersOf(calls).filter(({ isOut }) => isOut)).toHaveLength(0));
  });
});

describe('SessionRunPage, who takes part', () => {
  const combatants = [
    combatantFixture({ quantity: 2 }),
    combatantFixture({ id: 'combatant-2', name: 'Captain Vex', statblockId: null, npcId: 'vex', side: 'ALLY' }),
  ];
  const aria = encounterCharacterFixture({ name: 'Aria' });
  const nils = encounterCharacterFixture({ characterId: 'character-2', name: 'Nils', takesPart: false });
  const oda = articleFixture({ id: 'oda', name: 'Oda', category: 'PERSON', isCampaignArticle: true });

  function openLineUp(
    encounter: Parameters<typeof encounterFixture>[0] = {},
    campaign: Partial<CampaignFixture> = {},
    search = '?tab=initiative&encounter=encounter-1',
  ) {
    const app = openRun(
      {
        encounters: [encounterFixture({ usesActiveParty: false, combatants, party: [aria, nils], ...encounter })],
        ...campaign,
      },
      {},
      { search, people: [oda] },
    );
    app.characters.push({ ...app.characters[0]!, id: 'character-2', name: 'Nils' });
    return app;
  }

  const startButton = () => screen.findByRole('button', { name: 'Start the fight' });
  const start = async (user: UserEvent) => {
    await user.click(await startButton());
    await screen.findByRole('list', { name: 'Order of initiative' });
  };
  const character = (name: RegExp) => screen.findByRole('button', { name });
  const names = () => screen.getAllByRole('listitem', { name: /./ }).map((item) => item.getAttribute('aria-label'));
  const fighters = () =>
    screen
      .getAllByRole('list', { name: /^Fighters of/ })
      .flatMap((list) => within(list).getAllByRole('listitem', { name: /./ }))
      .filter((item) => item.id.startsWith('fighter-'))
      .map((item) => item.getAttribute('aria-label'));
  const pick = async (user: UserEvent, name: RegExp) => {
    if (!screen.queryByRole('combobox', { name: /^Search (monsters|own)/ })) {
      await user.click(screen.getByRole('button', { name: 'Add opponents and allies' }));
    }
    await user.click(await screen.findByRole('option', { name }));
  };
  const openDialog = async (user: UserEvent) => {
    const button = screen.getByRole('button', { name: 'Add combatants' });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    return screen.findByRole('dialog', { name: 'Add combatants' });
  };
  const addToFight = async (user: UserEvent) => {
    await user.click(screen.getByRole('button', { name: 'Add to the fight' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  };
  const setInitiative = (user: UserEvent, name: string, value: number) =>
    user.type(screen.getByRole('spinbutton', { name: `Initiative of ${name}` }), `${value}{Enter}`);
  const status = () => screen.getByText(/^(Preparation|Round \d)/, { selector: '[role="status"]' });
  const saved = () => waitFor(() => expect(screen.getByRole('button', { name: 'End fight' })).toBeEnabled());

  it('shows a character that a fixed choice leaves out and brings it in', async () => {
    const { user, calls, campaign, container } = openLineUp();
    const before = structuredClone(campaign.encounters);

    expect(await character(/^Nils/)).toHaveAttribute('aria-pressed', 'false');
    expect(await character(/^Aria/)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/fixed choice without Nils/)).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(await character(/^Nils/));
    expect(screen.queryByText(/fixed choice without/)).not.toBeInTheDocument();
    await start(user);

    expect(fighters()).toEqual(['Harbour Guard 1', 'Harbour Guard 2', 'Captain Vex', 'Aria', 'Nils']);
    expect(calls).toEqual([
      {
        name: 'startSessionFight',
        input: {
          id: 'session-1',
          encounterId: 'encounter-1',
          locale: 'en',
          selection: { characters: [{ characterId: 'character-2', takesPart: true }], combatants: [], added: [] },
        },
      },
    ]);
    expect(campaign.encounters).toEqual(before);
  });

  it('shows a character created after the page was opened', async () => {
    const { campaign } = openLineUp({ party: [aria] }, {}, '?encounter=encounter-1');
    await current('The gate');
    campaign.encounters = [{ ...campaign.encounters[0]!, party: [aria, nils] }];
    await openInitiative();

    expect(await character(/^Nils/)).toHaveAttribute('aria-pressed', 'false');
  });

  it('does not offer NPC sheets, and says nothing about characters that are not active', async () => {
    const { campaign, characters } = openLineUp();
    characters[1] = { ...characters[1]!, npcArticleId: 'oda' };
    campaign.encounters[0]!.party = [
      aria,
      nils,
      encounterCharacterFixture({ characterId: 'character-3', name: 'Bram', takesPart: false, status: 'DEAD' }),
    ];

    expect(await character(/^Bram · Level 3 · Dead/)).toHaveAttribute('aria-pressed', 'false');
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Nils/ })).not.toBeInTheDocument());
    expect(screen.queryByText(/fixed choice without/)).not.toBeInTheDocument();
  });

  it('starts as prepared when nothing was chosen, also after a choice was taken back', async () => {
    const { user, calls, hasUnsavedInput } = openLineUp();
    await user.click(await character(/^Nils/));
    await user.click(screen.getByRole('checkbox', { name: 'Harbour Guard' }));
    expect(hasUnsavedInput()).toBe(true);
    await user.click(await character(/^Nils/));
    await user.click(screen.getByRole('checkbox', { name: 'Harbour Guard' }));
    expect(hasUnsavedInput()).toBe(false);

    await start(user);
    expect(screen.getByText('Not in this fight: Nils')).toBeInTheDocument();

    expect(lastInput(calls, 'startSessionFight')!.selection).toBeNull();
    expect(fighters()).toEqual(['Harbour Guard 1', 'Harbour Guard 2', 'Captain Vex', 'Aria']);
  });

  it('sends only what was chosen: a character and a monster less, and another number', async () => {
    const rat = combatantFixture({ id: 'combatant-3', name: 'Harbour Rat', statblockId: 'statblock-2', quantity: 3 });
    const { user, calls } = openLineUp({ combatants: [...combatants, rat] });

    await user.click(await character(/^Aria/));
    const guard = screen.getByRole('checkbox', { name: 'Harbour Guard' });
    await user.click(guard);
    expect(guard).not.toBeChecked();
    expect(screen.getByRole('spinbutton', { name: 'Number of Harbour Guard' })).toBeDisabled();
    const count = screen.getByRole('spinbutton', { name: 'Number of Harbour Rat' });
    await user.clear(count);
    await user.type(count, '1{Enter}');
    expect(screen.queryByRole('spinbutton', { name: 'Number of Captain Vex' })).not.toBeInTheDocument();
    await start(user);

    expect(fighters()).toEqual(['Captain Vex', 'Harbour Rat']);
    expect(lastInput(calls, 'startSessionFight')!.selection).toEqual({
      characters: [{ characterId: 'character-1', takesPart: false }],
      combatants: [
        { combatantId: 'combatant-1', quantity: 0 },
        { combatantId: 'combatant-3', quantity: 1 },
      ],
      added: [],
    });
  });

  it('cannot start a fight without anybody', async () => {
    const { user } = openLineUp({ combatants: combatants.slice(0, 1) });
    await user.click(await character(/^Aria/));
    await user.click(screen.getByRole('checkbox', { name: 'Harbour Guard' }));

    expect(await startButton()).toBeDisabled();
    expect(screen.getByText('Choose at least one who takes part.')).toBeInTheDocument();
  });

  it('adds monsters and NPCs for this fight only and keeps a deselected one in the list', async () => {
    const { user, calls } = openLineUp();
    await startButton();

    await pick(user, /^Harbour Guard/);
    expect(screen.queryByRole('option', { name: /^Captain Vex/ })).not.toBeInTheDocument();
    await pick(user, /^Oda/);
    await waitFor(() => expect(screen.queryByRole('option', { name: /^Oda/ })).not.toBeInTheDocument());
    const [, guard] = screen.getAllByRole('listitem', { name: 'Harbour Guard' });
    await user.click(within(guard!).getByRole('button', { name: 'One more' }));
    await user.click(screen.getByRole('checkbox', { name: 'Oda' }));
    expect(names()).toEqual(['Harbour Guard', 'Captain Vex', 'Harbour Guard', 'Oda']);
    await start(user);

    expect(fighters()).toEqual([
      'Harbour Guard 1',
      'Harbour Guard 2',
      'Harbour Guard 3',
      'Harbour Guard 4',
      'Captain Vex',
      'Aria',
    ]);
    expect(lastInput(calls, 'startSessionFight')!.selection).toEqual({
      characters: [],
      combatants: [],
      added: [
        {
          id: null,
          name: 'Harbour Guard',
          entryId: null,
          statblockId: 'statblock-1',
          npcId: null,
          side: 'ENEMY',
          quantity: 2,
          loot: [],
        },
      ],
    });
  });

  it('offers own stat blocks and NPCs without a rule system, and searches no compendium', async () => {
    const { user, fetchGraphQL } = openLineUp({}, { rulePlugin: null });
    await startButton();

    await user.click(screen.getByRole('button', { name: 'Add opponents and allies' }));
    expect(await screen.findByRole('option', { name: /^Harbour Guard/ })).toBeInTheDocument();
    await user.type(screen.getByRole('combobox', { name: 'Search own stat blocks and NPCs' }), 'xyz');

    expect(await screen.findByText('Nothing found. Try another name.')).toBeInTheDocument();
    const queries = vi.mocked(fetchGraphQL).mock.calls.map(([{ query }]) => query);
    expect(queries.filter((query) => query.includes('query useEntrySearchQuery'))).toEqual([]);
  });

  it('shows the choice again before a fight starts again, and can go back', async () => {
    const { user } = openLineUp();
    await start(user);
    await user.click(screen.getByRole('button', { name: 'End fight' }));
    const again = () => screen.findByRole('button', { name: 'Start again' });

    await user.click(await again());
    expect(screen.getByRole('region', { name: 'Ambush at the docks' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await again()).toHaveFocus();

    await user.click(await again());
    await user.click(await character(/^Nils/));
    await start(user);
    expect(fighters()).toContain('Nils');
    await user.click(screen.getByRole('button', { name: 'End fight' }));
    expect(await again()).toBeInTheDocument();
  });

  it('adds a late character and more monsters to a running fight, which join their group', async () => {
    const { user, calls, campaign } = openLineUp();
    const before = structuredClone(campaign.encounters);
    await start(user);
    await setInitiative(user, 'Harbour Guard', 12);
    await setInitiative(user, 'Captain Vex', 9);
    await setInitiative(user, 'Aria', 7);
    await user.click(screen.getByRole('button', { name: 'Start round 1' }));

    const dialog = await openDialog(user);
    expect(within(dialog).queryByRole('button', { name: /^Aria/ })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Add to the fight' })).toBeDisabled();
    await user.click(within(dialog).getByRole('button', { name: /^Nils/ }));
    await pick(user, /^Harbour Guard/);
    expect(screen.queryByRole('option', { name: /^Captain Vex/ })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'One more' }));
    await expectNoAxeViolations(document.body);
    await addToFight(user);

    expect(screen.getByRole('button', { name: 'Add combatants' })).toHaveFocus();
    expect(fighters()).toEqual([
      'Harbour Guard 1',
      'Harbour Guard 2',
      'Harbour Guard 3',
      'Harbour Guard 4',
      'Captain Vex',
      'Aria',
      'Nils',
    ]);
    expect(screen.getByRole('spinbutton', { name: 'Initiative of Harbour Guard' })).toHaveValue('12');
    expect(status()).toHaveTextContent('Round 1 · Harbour Guard');
    expect(lastInput(calls, 'addSessionFighters')).toMatchObject({
      id: 'session-1',
      encounterId: 'encounter-1',
      characterIds: ['character-2'],
      combatants: [{ statblockId: 'statblock-1', side: 'ENEMY', quantity: 2 }],
    });
    expect(campaign.encounters).toEqual(before);
  });

  it('keeps the choice in the dialog when adding fails', async () => {
    const { user, failures } = openLineUp();
    await start(user);
    failures.set('addSessionFighters', 'A fight has at most 200 fighters.');

    const dialog = await openDialog(user);
    await user.click(within(dialog).getByRole('button', { name: /^Nils/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Add to the fight' }));

    expect(await screen.findByText('A fight has at most 200 fighters.')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /^Nils/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it.each(['rolling', 'typing'])('gives a late character an initiative by %s', async (way) => {
    vi.spyOn(dice, 'rollDice').mockReturnValue(13);
    const { user, calls } = openLineUp({ combatants: combatants.slice(0, 1) });
    await start(user);
    await setInitiative(user, 'Harbour Guard', 20);
    await setInitiative(user, 'Aria', 10);
    await user.click(screen.getByRole('button', { name: 'Start round 1' }));
    await user.click(within(await openDialog(user)).getByRole('button', { name: /^Nils/ }));
    await addToFight(user);

    const group = screen.getAllByRole('listitem', { name: 'Nils' })[0]!;
    expect(within(group).getByText('No initiative yet')).toBeInTheDocument();
    await (way === 'rolling'
      ? user.click(within(group).getByRole('button', { name: 'Roll for Nils' }))
      : setInitiative(user, 'Nils', 15));

    expect(screen.queryByText('No initiative yet')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Roll for/ })).not.toBeInTheDocument();
    expect(document.body).not.toHaveFocus();
    expect(fighters()).toEqual(['Harbour Guard 1', 'Harbour Guard 2', 'Nils', 'Aria']);
    await waitFor(() =>
      expect(lastInput(calls, 'changeSessionFight')!.fighters).toContainEqual(
        expect.objectContaining({ fighterId: 'character-2', initiative: 15 }),
      ),
    );
  });

  it('removes one fighter and a whole group, each with undo and the focus on a neighbour', async () => {
    const { user, calls, router } = openLineUp();
    const all = ['Harbour Guard 1', 'Harbour Guard 2', 'Captain Vex', 'Aria'];
    await start(user);
    await setInitiative(user, 'Harbour Guard', 12);
    await user.click(screen.getByRole('button', { name: 'Start round 1' }));

    await user.click(screen.getByRole('button', { name: 'Remove Harbour Guard 1 from the fight' }));
    expect(fighters()).toEqual(['Harbour Guard 2', 'Captain Vex', 'Aria']);
    expect(document.activeElement).toHaveAccessibleName('Harbour Guard 2');
    await waitFor(() =>
      expect(lastInput(calls, 'changeSessionFight')).toMatchObject({ removedFighterIds: ['combatant-1-1'] }),
    );
    await saved();
    await user.click(await undo('Removed Harbour Guard 1 from the fight'));
    expect(fighters()).toEqual(all);
    await saved();
    expect(fighters()).toEqual(all);

    await user.click(screen.getByRole('button', { name: 'Remove all: Harbour Guard' }));
    expect(fighters()).toEqual(['Captain Vex', 'Aria']);
    expect(document.activeElement).toHaveAccessibleName('Captain Vex');
    expect(status()).toHaveTextContent('Round 1 · Captain Vex');
    await saved();
    await act(() => router.navigate('/'));
    const count = calls.length;
    await user.click(await undo('Removed Harbour Guard from the fight'));
    await waitFor(() => expect(calls).toHaveLength(count + 1));
    await act(() => router.navigate(`${path}?tab=initiative&encounter=encounter-1`));

    await screen.findByRole('list', { name: 'Order of initiative' });
    await waitFor(() => expect(fighters()).toEqual(all));
    expect(status()).toHaveTextContent('Round 1 · Harbour Guard');
  });

  it('says that nobody is left, with the focus still in the fight, and takes a removed character back', async () => {
    const { user } = openLineUp({ combatants: [], party: [aria] });
    await start(user);

    await user.click(screen.getByRole('button', { name: 'Remove Aria from the fight' }));
    expect(screen.getByText('Nobody is in this fight any more.')).toBeInTheDocument();
    expect(status()).toHaveFocus();

    await user.click(within(await openDialog(user)).getByRole('button', { name: /^Aria/ }));
    await addToFight(user);
    expect(fighters()).toEqual(['Aria']);
  });

  it('loses nobody when an undo runs while others are being added', async () => {
    const { user, hold, started } = openLineUp();
    await start(user);
    await user.click(screen.getByRole('button', { name: 'Remove Captain Vex from the fight' }));
    await user.click(within(await openDialog(user)).getByRole('button', { name: /^Nils/ }));
    const release = hold('useAddSessionFightersMutation');
    await user.click(screen.getByRole('button', { name: 'Add to the fight' }));
    await waitFor(() => expect(started).toContain('useAddSessionFightersMutation'));
    const toast = screen.getByText('Removed Captain Vex from the fight').closest<HTMLElement>('li')!;
    fireEvent.click(within(toast).getByRole('button', { name: 'Undo', hidden: true }));
    release();

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await saved();
    expect(fighters().toSorted()).toEqual(['Aria', 'Captain Vex', 'Harbour Guard 1', 'Harbour Guard 2', 'Nils']);
  });
});

describe('SessionRunPage, scenes of earlier sessions', () => {
  const pathOfScenes = (...sceneIds: string[]) =>
    sceneIds.map((sceneId) => ({
      __typename: 'SessionPathStep',
      stepId: sceneId,
      sceneId,
      sceneName: sceneId,
      isSceneAvailable: true,
      note: null,
    }));
  const playedSession = (id: string, title: string, date: string, ...sceneIds: string[]) =>
    sessionFixture({
      id,
      title,
      date,
      status: 'PLAYED',
      run: sessionRunFixture({ path: pathOfScenes(...sceneIds) }),
    });
  const running = sessionFixture({
    plan: sessionPlanFixture({ startScene: sceneRef(gate), expectedScenes: [sceneRef(tower)] }),
  });
  const history = [
    running,
    playedSession('session-a', 'The arrival', '2026-01-02T19:00:00', 'gate', 'vault'),
    playedSession('session-b', 'The return', '2026-02-06T19:00:00', 'gate'),
  ];

  it('names the earlier sessions of the current scene and links to them', async () => {
    const { container } = openRun({ sessions: history });
    await current('The gate');

    const links = [screen.getByRole('link', { name: 'The return' }), screen.getByRole('link', { name: 'The arrival' })];
    expect(screen.getByText('Played in')).toBeInTheDocument();
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/campaigns/campaign-1/sessions/session-b',
      '/campaigns/campaign-1/sessions/session-a',
    ]);
    await expectNoAxeViolations(container);
  });

  it('says so on the transitions and in the picker, apart from what was visited now', async () => {
    const { user } = openRun({ sessions: history });
    await current('The gate');

    const transition = within(region('Where to')).getByRole('button', { name: /The vault/ });
    expect(transition).toHaveTextContent('Played in The arrival');
    expect(within(transition).queryByRole('link')).not.toBeInTheDocument();

    await user.click(transition);
    await current('The vault');
    await user.click(screen.getByRole('button', { name: 'Other scene' }));

    expect(screen.getByRole('option', { name: /The gate/ })).toHaveTextContent(
      'The gate Already played in this session · Played in The return, The arrival',
    );
    expect(screen.getByRole('option', { name: 'The tower' })).toBeInTheDocument();
  });

  it('shows the played mark of a scene that no earlier session passed', async () => {
    openRun({}, {}, { played: ['gate', 'vault'] });
    await current('The gate');

    // Once under the heading of the current scene and once on the way to the vault.
    expect(screen.getAllByText('Played')).toHaveLength(2);
    expect(within(region('Where to')).getByRole('button', { name: /The vault/ })).toHaveTextContent('Played');
    expect(within(region('Where to')).getByRole('button', { name: /The cellar/ })).not.toHaveTextContent('Played');
    expect(screen.queryByText('Played in')).not.toBeInTheDocument();
  });
});
