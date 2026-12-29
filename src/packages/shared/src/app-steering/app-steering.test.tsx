import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { type AppCommands, AppCommandSection, useAppCommands } from '../app-commands';
import {
  articleFixture,
  campaignFixture,
  createFixtureApi,
  sessionFixture,
  sessionRunFixture,
  statblockFixture,
} from '../test/api-fixtures';
import { findDetails, queryDetails } from '../test/find-details';
import { renderApp } from '../test/render-app';
import { createTestPlatform, testStudioDownloadUrl } from '../test/test-platform';
import { type AppSteering, createAppSteering } from './create-app-steering';
import { useAppSteeringView } from './use-app-steering-view';

const vexUuid = '11111111-2222-3333-4444-555555555555';
const vexId = btoa(`Article:${vexUuid.replaceAll('-', '')}`);
const vex = articleFixture({ id: vexId, name: 'Captain Vex', content: '## Plan\n\nFish.', isCampaignArticle: true });
const articlePath = `/campaigns/campaign-1/articles/${vexId}`;

function openApp(path: string) {
  const onMutation = vi.fn();
  let steering!: AppSteering;
  let appCommands!: AppCommands;

  function Probe() {
    const commands = useAppCommands();
    const view = useAppSteeringView();
    useEffect(() => {
      appCommands = commands;
      steering = createAppSteering({ appCommands: commands, view, allows: () => true });
    }, [commands, view]);
    return null;
  }

  const app = renderApp({
    path,
    shellExtension: <Probe />,
    fetchGraphQL: createFixtureApi({
      campaigns: [
        campaignFixture({
          statblocks: [statblockFixture()],
          sessions: [sessionFixture({ run: sessionRunFixture() })],
          linkTargets: [
            {
              __typename: 'LinkTarget',
              kind: 'STATBLOCK',
              targetId: 'statblock-1',
              name: 'Harbour Guard',
              aliases: [],
              category: null,
              isCampaignArticle: false,
            },
          ],
        }),
      ],
      articles: [vex],
      onMutation,
    }),
  });
  const run = (id: string, parameters?: Record<string, string>) => act(() => steering.run(id, parameters));
  const waitForCommand = (id: string) =>
    waitFor(() => expect(steering.list().map((command) => command.id)).toContain(id));

  return {
    ...app,
    onMutation,
    run,
    waitForCommand,
    user: userEvent.setup(),
    view: () => steering.view(),
    commands: () => appCommands.list(),
  };
}

describe('commands for the agent', () => {
  it('offers the download of the Studio as a change, and only where there is one', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    const downloads = (list: AppCommands) => list.list().filter(({ id }) => id === 'studio.download');
    let current!: AppCommands;
    function Probe() {
      const commands = useAppCommands();
      useEffect(() => {
        current = commands;
      }, [commands]);
      return null;
    }

    const first = renderApp({ shellExtension: <Probe /> });
    await screen.findByText('Start your first campaign');
    expect(downloads(current)).toEqual([]);
    first.unmount();

    renderApp({
      shellExtension: <Probe />,
      platform: { ...createTestPlatform(), studioDownloadUrl: testStudioDownloadUrl },
    });
    await waitFor(() => expect(downloads(current)).toEqual([expect.objectContaining({ effect: 'change' })]));
    await act(() => current.execute('studio.download', {}));

    expect(open).toHaveBeenCalledExactlyOnceWith(testStudioDownloadUrl, '_blank', 'noopener,noreferrer');
    expect(window.localStorage.getItem('dm-tool-studio-hint-dismissed')).toBe('true');
    open.mockRestore();
  });

  it('says for every core command what it does', async () => {
    const { commands, waitForCommand } = openApp(articlePath);
    await waitForCommand('article.edit');
    await waitForCommand('statblock.create');

    const idsOf = (effect: string) =>
      commands()
        .filter((command) => command.effect === effect)
        .map(({ id }) => id)
        .sort();
    expect(idsOf('change')).toEqual([
      'appearance.language',
      'appearance.paper',
      'appearance.theme',
      'appearance.units',
      'article.mark-not-played',
      'article.mark-played',
      'article.markReady',
      'article.publish',
      'article.unpublish',
    ]);
    expect(idsOf('play')).toEqual([]);
    expect(idsOf('show')).toMatchInlineSnapshot(`
      [
        "app.refresh",
        "article.create",
        "article.edit",
        "book.open",
        "campaign.articles",
        "campaign.books",
        "campaign.characters",
        "campaign.compendium",
        "campaign.create",
        "campaign.encounters",
        "campaign.members",
        "campaign.npcs",
        "campaign.overview",
        "campaign.plan",
        "campaign.sessions",
        "campaign.settings",
        "campaign.statblocks",
        "campaign.story",
        "campaign.switch",
        "campaignArticle.open",
        "character.create",
        "character.open",
        "compendium.open",
        "encounter.create",
        "encounter.open",
        "navigation.admin",
        "navigation.campaigns",
        "navigation.characters",
        "navigation.compendium",
        "navigation.dashboard",
        "navigation.settings",
        "navigation.worlds",
        "notifications.show",
        "npc.create",
        "page.copyLink",
        "page.highlight",
        "page.message",
        "session.create",
        "session.open",
        "session.run",
        "session.writeLog",
        "sideTool.books",
        "sideTool.close",
        "sideTool.compendium",
        "sideTool.details",
        "statblock.create",
        "statblock.open",
        "world.create",
        "world.members",
        "world.open",
        "world.overview",
        "world.settings",
        "world.wiki",
        "worldArticle.open",
      ]
    `);
    expect(
      commands()
        .filter(({ section }) => section === AppCommandSection.Page)
        .map(({ id }) => id)
        .sort(),
    ).toEqual([
      'article.edit',
      'article.mark-not-played',
      'article.mark-played',
      'article.markReady',
      'article.publish',
      'article.unpublish',
      'page.copyLink',
      'page.highlight',
      'page.message',
    ]);
  });

  it.each([vexId, vexUuid])('opens the editor with a draft and leaves saving to the person (%s)', async (articleId) => {
    const { run, waitForCommand, onMutation, view, user } = openApp(articlePath);
    await waitForCommand('article.edit');

    await run('article.edit', { articleId, name: 'Vexia', content: 'New text.' });

    expect(await screen.findByRole('textbox', { name: 'Name' })).toHaveValue('Vexia');
    expect(screen.getByRole('textbox', { name: 'Content' })).toHaveTextContent('New text.');
    expect(onMutation).not.toHaveBeenCalled();
    expect(view().hasUnsavedInput).toBe(true);
    await expect(run('article.edit', { content: 'Other.' })).rejects.toMatchObject({ kind: 'unavailable' });
    await expect(run('navigation.dashboard')).rejects.toMatchObject({ kind: 'unsaved-input' });

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(view().hasUnsavedInput).toBe(false);
  });

  it('refuses a draft for another article and opens the editor without one', async () => {
    const { run, waitForCommand, view } = openApp(articlePath);
    await waitForCommand('article.edit');

    await expect(run('article.edit', { articleId: 'other', content: 'x' })).rejects.toMatchObject({
      kind: 'invalid-parameters',
    });
    expect(screen.queryByRole('textbox', { name: 'Name' })).not.toBeInTheDocument();

    await run('article.edit');
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Captain Vex');
    expect(view().hasUnsavedInput).toBe(false);
  });

  it('has no unsaved basics after the colour was saved and the name was restored', async () => {
    const { view, user, onMutation } = openApp('/campaigns/campaign-1/settings');
    const name = await screen.findByRole('textbox', { name: /^Name/ });
    await user.type(name, '!');
    expect(view().hasUnsavedInput).toBe(true);

    await user.click(screen.getByRole('radio', { name: 'Red' }));
    const campaign = campaignFixture({ appearance: { __typename: 'Appearance', color: 'RED', coverImageId: null } });
    onMutation.mockReturnValueOnce({ changeCampaignAppearance: { campaign, errors: null } });
    await user.click(screen.getByRole('button', { name: 'Save appearance' }));
    await waitFor(() => expect(onMutation).toHaveBeenCalled());
    await user.type(name, '{Backspace}');

    await waitFor(() => expect(view().hasUnsavedInput).toBe(false));
  });

  it('cannot leave the campaign settings until the change is saved', async () => {
    const { run, view, user, onMutation, router } = openApp('/campaigns/campaign-1/settings');
    await user.type(await screen.findByRole('textbox', { name: /Party name/ }), 'The Drowned');
    expect(view().hasUnsavedInput).toBe(true);
    await expect(run('navigation.dashboard')).rejects.toMatchObject({ kind: 'unsaved-input' });

    const error = { __typename: 'ValidationError', __isError: 'ValidationError', message: 'Not now' };
    onMutation.mockReturnValueOnce({ changeCampaignParty: { campaign: null, errors: [error] } });
    await user.click(screen.getByRole('button', { name: 'Save party' }));
    expect(await screen.findByText('Not now')).toBeInTheDocument();
    expect(view().hasUnsavedInput).toBe(true);

    onMutation.mockReturnValueOnce({ changeCampaignParty: { campaign: campaignFixture(), errors: null } });
    await user.click(screen.getByRole('button', { name: 'Save party' }));
    await waitFor(() => expect(view().hasUnsavedInput).toBe(false));
    await run('navigation.dashboard');
    expect(router.state.location.pathname).toBe('/');
  });

  it('highlights a section of the page and shows a message', async () => {
    const { run, waitForCommand } = openApp(articlePath);
    await waitForCommand('article.edit');

    await run('page.highlight', { section: 'Plan#1' });
    expect(screen.getByRole('heading', { name: 'Plan' })).toHaveAttribute('data-spotlight');
    await expect(run('page.highlight', { section: 'Gone#1' })).rejects.toMatchObject({ kind: 'invalid-parameters' });

    await run('page.message', { text: '<b>Vex</b> waits' });
    expect(await screen.findByText('<b>Vex</b> waits')).toBeInTheDocument();
    expect(screen.getByText('Message of the agent')).toBeInTheDocument();
    await expect(run('page.message', { text: 'x'.repeat(501) })).rejects.toThrow('too long');
  });

  it('opens the side panel beside the page without taking the focus', async () => {
    const { run, waitForCommand, view, user } = openApp('/campaigns/campaign-1/sessions/session-1/run');
    await waitForCommand('session.scene');
    const page = await screen.findByRole('heading', { level: 1 });
    const search = screen.getByRole('button', { name: 'Search and commands' });
    act(() => search.focus());

    await run('statblock.open', { campaignId: 'campaign-1', statblockId: 'statblock-1' });

    expect(await findDetails('Harbour Guard')).toBeInTheDocument();
    expect(search).toHaveFocus();
    expect(page.closest('[aria-hidden="true"]')).toBeNull();
    expect(view().openEntry).toEqual({ kind: 'statblock', id: 'statblock-1', title: 'Harbour Guard' });
    await user.click(page);
    expect(await findDetails('Harbour Guard')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(queryDetails()).not.toBeInTheDocument());
    expect(view().openEntry).toBeNull();
  });

  it('switches the tabs of a running session', async () => {
    const { run, waitForCommand, router } = openApp('/campaigns/campaign-1/sessions/session-1/run');
    await waitForCommand('session.initiative');

    await run('session.initiative');
    expect(router.state.location.search).toBe('?tab=initiative');
    await run('session.scene');
    expect(router.state.location.search).toBe('');
  });

  it('copies the link of the open view with its filters', async () => {
    const { run, waitForCommand, platform } = openApp('/campaigns/campaign-1/npcs?q=vex');
    await waitForCommand('page.copyLink');

    await run('page.copyLink');

    expect(platform.links.copy).toHaveBeenCalledExactlyOnceWith('/campaigns/campaign-1/npcs?q=vex');
    expect(await screen.findByText('Link copied')).toBeInTheDocument();
  });
});
