import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import {
  campaignFixture,
  characterFixture,
  createFixtureApi,
  sessionFixture,
  sessionLogFixture,
  sessionRunFixture,
} from '../test/api-fixtures';
import { renderApp } from '../test/render-app';
import { createSessionMutations } from '../test/session-api';

const step = (stepId: string, sceneName: string | null, note: string | null = null) => ({
  __typename: 'SessionPathStep',
  stepId,
  sceneId: sceneName,
  sceneName,
  isSceneAvailable: true,
  note,
});
const player = {
  viewerCanEdit: false,
  viewerCanVote: true,
  plan: null,
  run: null,
};
const diary = {
  kind: 'DIARY',
  text: 'Dear diary',
  author: { __typename: 'SessionLogAuthor', displayName: 'Mira Stone', isViewer: true },
};

function open(
  session: Parameters<typeof sessionFixture>[0],
  campaignOverrides: Parameters<typeof campaignFixture>[0] = {},
  path = '',
) {
  const campaign = campaignFixture({ sessions: [sessionFixture(session)], ...campaignOverrides });
  const api = createSessionMutations(campaign);
  const failing = new Set<string>();
  const failQuery = (name: string) => {
    failing.add(name);
    return () => void failing.delete(name);
  };
  let held = Promise.resolve();
  const holdMutations = () => {
    let release = () => {};
    held = new Promise((resolve) => (release = resolve));
    return () => release();
  };
  const app = renderApp({
    path: `/campaigns/campaign-1/sessions/session-1${path}`,
    fetchGraphQL: createFixtureApi({
      campaigns: [campaign],
      onQuery: (name) => {
        if (failing.has(name)) {
          throw new Error('No connection');
        }
        return {};
      },
      onMutation: async (name, variables) => {
        await held;
        return api.onMutation!(name, variables);
      },
    }),
  });

  return { ...app, ...api, failQuery, holdMutations, campaign, user: userEvent.setup() };
}

const findLogs = () => screen.findByRole('region', { name: 'Session log' });

describe('SessionLogs', () => {
  const logs = [
    sessionLogFixture(),
    sessionLogFixture({ id: 'log-2', kind: 'SUMMARY', createdAt: '2026-12-06T08:00:00Z' }),
  ];

  it('jumps to the entry the link points to, and not again when it changes', async () => {
    const scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView');
    const { user } = open({ logs }, {}, '?log=log-2');

    const entry = await screen.findByRole('article', { name: 'Summary' });
    await waitFor(() => expect(entry).toHaveFocus());
    expect(entry).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('article', { name: 'Game master log' })).not.toHaveAttribute('aria-current');

    expect(scrollIntoView.mock.contexts.at(-1)).toBe(entry);
    expect(scrollIntoView).toHaveBeenLastCalledWith(expect.objectContaining({ block: 'start' }));
    scrollIntoView.mockClear();

    await user.click(within(entry).getByRole('switch', { name: 'Show to the group' }));

    expect(await within(entry).findByText('Visible to the group')).toBeInTheDocument();
    expect(entry).not.toHaveFocus();
    expect(scrollIntoView).not.toHaveBeenCalled();
    scrollIntoView.mockRestore();
  });

  it('does nothing for a link to an entry that is not there', async () => {
    open({ logs }, {}, '?log=gone');

    const entries = await screen.findAllByRole('article');

    expect(entries.filter((entry) => entry.hasAttribute('aria-current'))).toEqual([]);
    expect(document.body).toHaveFocus();
  });

  it('drafts the game master log from the path and the live notes and saves it only on request', async () => {
    const { user, calls, container, router } = open({
      run: sessionRunFixture({
        path: [step('1', 'The gate'), step('2', null, 'They bribed the guard'), step('3', 'The vault')],
        notes: 'The baron lies',
      }),
    });

    await user.click(within(await findLogs()).getByRole('link', { name: 'Write log' }));
    const form = await screen.findByRole('form', { name: 'New game master log' });
    await waitFor(() => expect(form).toHaveFocus());
    expect(within(form).getByRole('textbox', { name: 'Text' })).toHaveTextContent(/The gate.*The vault/);
    expect(within(form).getByRole('textbox', { name: 'Text' })).not.toHaveTextContent('bribed');
    expect(within(form).getByRole('textbox', { name: 'Secret part' })).toHaveTextContent(
      /The gate: They bribed the guard.*The baron lies/,
    );
    expect(within(form).getByText('Players read this once the session is marked as played.')).toBeInTheDocument();
    expect(calls).toEqual([]);
    expect(router.state.location.pathname).toBe('/campaigns/campaign-1/sessions/session-1/logs/new');
    await expectNoAxeViolations(container);

    await user.click(within(form).getByRole('button', { name: 'Create' }));

    const entry = await screen.findByRole('article', { name: 'Game master log' });
    expect(within(entry).getByText('Visible after the session')).toBeInTheDocument();
    expect(within(entry).getByText('Only game masters')).toBeInTheDocument();
    expect(calls).toMatchObject([
      { name: 'addSessionLog', input: { sessionId: 'session-1', kind: 'GAME_MASTER', characterId: null } },
    ]);
    await waitFor(() =>
      expect(router.state.location).toMatchObject({
        pathname: '/campaigns/campaign-1/sessions/session-1',
        search: '?log=new-log-1',
      }),
    );
    await waitFor(() => expect(screen.queryByRole('form', { name: 'New game master log' })).not.toBeInTheDocument());
    await expectNoAxeViolations(container);
  });

  it('keeps the text and shows the message when saving fails', async () => {
    const { user, failures } = open({ run: sessionRunFixture({ notes: 'The baron lies' }) }, {}, '/logs/new');
    failures.set('addSessionLog', 'The log is too long.');

    await user.click(await screen.findByRole('button', { name: 'Create' }));

    expect(await screen.findByText('The log is too long.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Secret part' })).toHaveTextContent('The baron lies');
  });

  it('releases the secret part of an own log', async () => {
    const { user, calls } = open({
      status: 'PLAYED',
      logs: [sessionLogFixture({ secret: 'The baron did it', isSecretReleased: false })],
    });

    const secret = await screen.findByRole('region', { name: 'Secret part' });
    expect(screen.getByText('Visible to the group')).toBeInTheDocument();
    await user.click(
      within(secret).getByRole('switch', { name: 'Players may read the secret part after the session' }),
    );

    await waitFor(() => expect(within(secret).queryByText('Only game masters')).not.toBeInTheDocument());
    expect(calls).toEqual([{ name: 'setSessionLogSecretRelease', input: { id: 'log-1', isReleased: true } }]);
  });

  it('lets a player write a diary for a character and show it to the group', async () => {
    const { user, calls, container } = open(
      { ...player },
      {
        viewerRole: 'PLAYER',
        viewerCanEdit: false,
        characters: [characterFixture({ id: 'character-1', name: 'Mira' })],
      },
    );

    await user.click(within(await findLogs()).getByRole('link', { name: 'Write log' }));
    const form = await screen.findByRole('form', { name: 'New entry' });
    expect(within(form).queryByRole('textbox', { name: 'Secret part' })).not.toBeInTheDocument();
    expect(within(form).getByRole('button', { name: 'Create' })).toBeDisabled();
    await user.click(within(form).getByRole('textbox', { name: 'Text' }));
    await user.paste('Dear diary');
    await user.click(await within(form).findByRole('combobox', { name: 'Character' }));
    await user.click(await screen.findByRole('option', { name: 'Mira' }));
    await expectNoAxeViolations(container);
    await user.click(within(form).getByRole('button', { name: 'Create' }));

    const entry = await screen.findByRole('article', { name: 'Diary of Mira' });
    expect(within(entry).getByText('Only you')).toBeInTheDocument();
    await user.click(within(entry).getByRole('switch', { name: 'Show to the group' }));
    expect(await within(entry).findByText('Visible to the group')).toBeInTheDocument();
    expect(calls).toEqual([
      {
        name: 'addSessionLog',
        input: {
          sessionId: 'session-1',
          kind: 'DIARY',
          text: 'Dear diary',
          secret: null,
          characterId: 'character-1',
        },
      },
      { name: 'setSessionLogRelease', input: { id: 'new-log-1', isReleased: true } },
    ]);
  });

  it.each([
    { isReleased: false, hint: 'Nobody else reads an entry until you show it to the group.' },
    { isReleased: true, hint: 'The group reads your changes as soon as you save.' },
  ])('says who reads the changes of an entry with release $isReleased', async ({ isReleased, hint }) => {
    const { user } = open({ ...player, logs: [sessionLogFixture({ ...diary, isReleased })] }, { viewerCanEdit: false });

    await user.click(await screen.findByRole('button', { name: 'Edit Diary' }));

    expect(await screen.findByText(hint)).toBeInTheDocument();
  });

  it('keeps the text and the character when the characters fail to load', async () => {
    const silence = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const character = { __typename: 'SessionLogCharacter', characterId: 'character-1', name: 'Mira' };
    const { user, calls, failQuery, container } = open(
      { ...player, logs: [sessionLogFixture({ ...diary, character })] },
      { viewerCanEdit: false },
    );
    failQuery('sessionLogEditorQuery');

    await user.click(await screen.findByRole('button', { name: 'Edit Diary' }));
    await user.click(screen.getByRole('textbox', { name: 'Text' }));
    await user.paste('More: ');
    expect(await screen.findByText(/Your characters could not be loaded/)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Character' })).toHaveTextContent('Mira');
    await expectNoAxeViolations(container);
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(calls).toMatchObject([
        {
          name: 'updateSessionLog',
          input: { text: expect.stringContaining('More: ') as string, characterId: 'character-1' },
        },
      ]),
    );
    silence.mockRestore();
  });

  it('loads the draft again or cancels after a failure', async () => {
    const silence = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { user, failQuery, container } = open({ run: sessionRunFixture({ notes: 'The baron lies' }) });
    const recover = failQuery('newSessionLogQuery');

    await user.click(within(await findLogs()).getByRole('link', { name: 'Write log' }));
    expect(await screen.findByText('The draft could not be loaded')).toBeInTheDocument();
    await expectNoAxeViolations(container);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByText('The draft could not be loaded')).not.toBeInTheDocument());

    await user.click(await screen.findByRole('link', { name: 'Write log' }));
    expect(await screen.findByText('The draft could not be loaded')).toBeInTheDocument();
    recover();
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('textbox', { name: 'Secret part' })).toHaveTextContent('The baron lies');
    silence.mockRestore();
  });

  it('leaves the next page alone when a save ends after the page change', async () => {
    const { user, calls, router, holdMutations } = open(
      { run: sessionRunFixture({ notes: 'The baron lies' }) },
      {},
      '/logs/new',
    );
    const release = holdMutations();

    await user.click(await screen.findByRole('button', { name: 'Create' }));
    await act(() => router.navigate('/campaigns/campaign-1?filter=kept'));
    await act(async () => {
      release();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(calls.map(({ name }) => name)).toEqual(['addSessionLog']);
    expect(router.state.location).toMatchObject({ pathname: '/campaigns/campaign-1', search: '?filter=kept' });
  });

  it('changes the kind of an own entry', async () => {
    const { user, calls } = open({ ...player, logs: [sessionLogFixture(diary)] }, { viewerCanEdit: false });

    await user.click(await screen.findByRole('button', { name: 'Edit Diary' }));
    await user.click(await screen.findByRole('combobox', { name: 'Kind' }));
    await user.click(await screen.findByRole('option', { name: 'Summary' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('article', { name: 'Summary' })).toBeInTheDocument();
    expect(calls).toEqual([
      {
        name: 'updateSessionLog',
        input: { id: 'log-1', kind: 'SUMMARY', text: 'Dear diary', secret: null, characterId: null },
      },
    ]);
  });

  it('deletes at once and restores on undo in the old place', async () => {
    const { user, calls } = open({
      ...player,
      logs: [
        sessionLogFixture(diary),
        sessionLogFixture({ ...diary, id: 'log-2', kind: 'NOTES', createdAt: '2026-12-05T09:00:00Z' }),
      ],
    });

    await user.click(await screen.findByRole('button', { name: 'Delete Diary' }));
    await waitFor(() => expect(screen.queryByRole('article', { name: 'Diary' })).not.toBeInTheDocument());
    await user.click(await screen.findByRole('button', { name: /Undo/ }));

    expect(await screen.findByRole('article', { name: 'Diary' })).toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'Log entries' }))
        .getAllByRole('heading', { level: 4 })
        .map((heading) => heading.textContent),
    ).toEqual(['Diary', 'Notes']);
    expect(calls.map(({ name }) => name)).toEqual(['deleteSessionLog', 'restoreSessionLog']);
  });

  it('offers no change on the entries of others', async () => {
    open({
      ...player,
      status: 'PLAYED',
      logs: [
        sessionLogFixture({
          viewerCanEdit: false,
          author: { __typename: 'SessionLogAuthor', displayName: 'Hanna', isViewer: false },
        }),
      ],
    });

    const entry = await screen.findByRole('article', { name: 'Game master log' });
    expect(within(entry).getByText(/^Hanna · /)).toBeInTheDocument();
    expect(within(entry).queryAllByRole('button')).toEqual([]);
    expect(within(entry).queryByRole('switch')).not.toBeInTheDocument();
    expect(within(entry).queryByRole('region', { name: 'Secret part' })).not.toBeInTheDocument();
  });

  it('opens the editor through the command bar', async () => {
    const { user, router } = open({}, {}, '');
    await findLogs();
    await act(() => router.navigate('/campaigns/campaign-1'));

    await user.keyboard('{Control>}p{/Control}');
    await user.type(await screen.findByRole('combobox', { name: /./ }), 'write session');
    await user.click(await screen.findByRole('option', { name: /Write session log/ }));

    expect(await screen.findByRole('form', { name: 'New game master log' })).toBeInTheDocument();
  });
});
