import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@dm-tool/design-system/testing';

import {
  articleFixture,
  type CampaignFixture,
  campaignFixture,
  createFixtureApi,
  proposalFixture,
  sessionFixture,
  sessionPlanFixture,
  voterFixture,
  worldFixture,
} from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';
import { createSessionMutations } from '../../test/session-api';

const fridays = ['2099-01-02T19:00:00', '2099-01-09T19:00:00', '2099-01-16T19:00:00', '2099-01-23T19:00:00'];
const weekly = {
  __typename: 'Rhythm',
  kind: 'WEEKLY',
  slots: [{ __typename: 'RhythmSlot', day: 'FRIDAY', time: '19:00:00', weeks: [] }],
};
const you = voterFixture({ userId: 'user-1', displayName: 'Mira Stone', isViewer: true });
const ada = voterFixture();
const vote = (userId: string, value: string) => ({ __typename: 'SessionVote', userId, vote: value });

function openSessions(overrides: Parameters<typeof campaignFixture>[0] = {}, path = '/session-1') {
  const campaign: CampaignFixture = campaignFixture({ rhythm: weekly, freeSessionDates: fridays, ...overrides });
  const api = createSessionMutations(campaign);
  const app = renderApp({
    path: `/campaigns/campaign-1/sessions${path}`,
    fetchGraphQL: createFixtureApi({
      worlds: [worldFixture(), worldFixture({ id: 'world-2', name: 'Eberron' })],
      campaigns: [campaign],
      articles: [
        articleFixture({ id: 'scene-1', name: 'The gate', category: 'SCENE', isCampaignArticle: true }),
        articleFixture({ id: 'scene-2', name: 'The vault', category: 'SCENE', isCampaignArticle: true }),
        articleFixture({ id: 'person-1', name: 'Captain Vex', category: 'PERSON', isCampaignArticle: true }),
      ],
      onMutation: api.onMutation,
    }),
  });

  return { ...app, ...api, campaign, user: userEvent.setup() };
}

const inputsOf = (calls: { name: string; input: unknown }[], name: string) =>
  calls.filter((call) => call.name === name).map(({ input }) => input);

describe('CampaignSessionsPage', () => {
  it('groups the sessions and marks the open one', async () => {
    const { container } = openSessions({
      sessions: [
        sessionFixture({ title: 'The heist' }),
        sessionFixture({ id: 'session-2', title: 'The escape', status: 'SCHEDULED', date: fridays[0] }),
        sessionFixture({ id: 'session-3', title: 'The prologue', status: 'PLAYED', date: '2026-01-02T19:00:00' }),
      ],
    });

    const upcoming = await screen.findByRole('list', { name: 'Upcoming' });
    expect(
      within(upcoming)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual([expect.stringContaining('The escape'), expect.stringContaining('The heist')]);
    expect(within(upcoming).getByRole('link', { name: /The heist/ })).toHaveAttribute('aria-current', 'page');
    expect(
      within(screen.getByRole('list', { name: 'Past' })).getByRole('link', { name: /The prologue/ }),
    ).toBeVisible();
    await expectNoAxeViolations(container);
  });

  it('explains the status in a tooltip that opens with the keyboard', async () => {
    openSessions({ sessions: [sessionFixture({ status: 'SCHEDULED', date: fridays[0] })] });

    const status = await screen.findByRole('button', { name: 'Status: Scheduled' });
    status.focus();

    expect(await screen.findByRole('tooltip')).toHaveTextContent('The date is fixed.');
  });

  it('plans a session with one click on a free date', async () => {
    const { user, calls, router } = openSessions({}, '');

    const free = await screen.findByRole('list', { name: 'Next free dates' });
    await user.click(within(free).getAllByRole('button', { name: /^Plan a session on/ })[1]!);

    expect(await screen.findByRole('heading', { level: 2, name: 'Session 1' })).toBeInTheDocument();
    expect(inputsOf(calls, 'createSession')).toEqual([
      { campaignId: 'campaign-1', title: 'Session 1', date: '2099-01-09T19:00:00' },
    ]);
    expect(router.state.location.pathname).toBe('/campaigns/campaign-1/sessions/session-1');
  });

  it('creates a draft when the campaign plays by arrangement', async () => {
    const { user, calls } = openSessions(
      { rhythm: { __typename: 'Rhythm', kind: 'BY_ARRANGEMENT', slots: [] }, freeSessionDates: [] },
      '',
    );

    await user.click(await screen.findByRole('button', { name: 'New session' }));

    expect(await screen.findByRole('button', { name: 'Status: Draft' })).toBeInTheDocument();
    expect(inputsOf(calls, 'createSession')).toEqual([{ campaignId: 'campaign-1', title: 'Session 1', date: null }]);
  });

  it('renames a session in place', async () => {
    const { user, calls } = openSessions({ sessions: [sessionFixture()] });

    await user.click(await screen.findByRole('button', { name: 'Rename Session 1' }));
    await user.clear(screen.getByRole('textbox', { name: 'Title' }));
    await user.type(screen.getByRole('textbox', { name: 'Title' }), 'The heist{Enter}');

    expect(await screen.findByRole('heading', { level: 2, name: 'The heist' })).toBeInTheDocument();
    expect(inputsOf(calls, 'renameSession')).toEqual([{ id: 'session-1', title: 'The heist' }]);
  });

  it('starts a poll with three dates from the rhythm and a changed count', async () => {
    const { user, calls } = openSessions({ sessions: [sessionFixture()] });

    await user.click(await screen.findByRole('button', { name: 'Date poll…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Date poll' });
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(3);

    await user.click(within(dialog).getByRole('button', { name: 'More dates' }));
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(4);
    await user.click(within(dialog).getByRole('button', { name: 'Remove date 1' }));
    await user.click(within(dialog).getByRole('button', { name: 'Start the poll' }));

    expect(await screen.findByRole('button', { name: 'Status: Date poll' })).toBeInTheDocument();
    expect(inputsOf(calls, 'openDatePoll')).toEqual([{ id: 'session-1', dates: fridays.slice(1) }]);
    expect(screen.getByText('Nobody can vote yet')).toBeInTheDocument();
  });

  it('does not start a poll with an empty date', async () => {
    const { user } = openSessions({ sessions: [sessionFixture()], freeSessionDates: fridays.slice(0, 2) });

    await user.click(await screen.findByRole('button', { name: 'Date poll…' }));

    expect(await screen.findByRole('button', { name: 'Start the poll' })).toBeDisabled();
  });

  it('lets a player vote, withdraw the vote and see no preparation', async () => {
    const { user, calls, container } = openSessions({
      viewerRole: 'PLAYER',
      viewerCanEdit: false,
      sessions: [
        sessionFixture({
          status: 'DATE_POLL',
          viewerCanEdit: false,
          viewerCanVote: true,
          plan: null,
          voters: [ada, you],
          proposals: [
            proposalFixture({ proposalId: 'p1', date: fridays[0], votes: [vote('user-2', 'YES')] }),
            proposalFixture({ proposalId: 'p2', date: fridays[1], proposedBy: ada }),
          ],
        }),
      ],
    });

    const votes = await screen.findByRole('group', { name: /^Your vote for .*Jan 9, 2099/ });
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['Date', 'You', 'Ada']);
    expect(screen.getByText('Proposed by Ada')).toBeInTheDocument();
    expect(screen.getAllByText('Most votes')).toHaveLength(1);

    await user.click(within(votes).getByRole('button', { name: 'Maybe' }));
    await waitFor(() =>
      expect(within(votes).getByRole('button', { name: 'Maybe' })).toHaveAttribute('aria-pressed', 'true'),
    );
    await user.click(within(votes).getByRole('button', { name: 'Maybe' }));
    await waitFor(() =>
      expect(inputsOf(calls, 'voteOnDate')).toEqual([
        { id: 'session-1', proposalId: 'p2', vote: 'MAYBE' },
        { id: 'session-1', proposalId: 'p2', vote: null },
      ]),
    );

    expect(screen.getByRole('button', { name: 'Propose date' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /^Fix/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New session' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Preparation' })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('lets the game master remove a proposal with undo and fix the date', async () => {
    const { user, calls } = openSessions({
      sessions: [
        sessionFixture({
          status: 'DATE_POLL',
          voters: [ada],
          proposals: [
            proposalFixture({ proposalId: 'p1', date: fridays[0] }),
            proposalFixture({ proposalId: 'p2', date: fridays[1] }),
          ],
        }),
      ],
    });

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.queryByText('Most votes')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Remove .*Jan 2, 2099/ }));
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(inputsOf(calls, 'restoreDateProposal')).toHaveLength(1));

    await user.click(screen.getByRole('button', { name: /^Fix .*Jan 9, 2099/ }));

    expect(await screen.findByRole('button', { name: 'Status: Scheduled' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('keeps the poll and shows the message when a date cannot be fixed', async () => {
    const { user, failures } = openSessions({
      sessions: [sessionFixture({ status: 'DATE_POLL', proposals: [proposalFixture({ date: fridays[0] })] })],
    });
    failures.set('fixSessionDate', 'Somebody changed the session.');

    await user.click(await screen.findByRole('button', { name: /^Fix .*Jan 2, 2099/ }));

    expect(await screen.findByText('Somebody changed the session.')).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('keeps quick changes to the preparation in order', async () => {
    const { user, calls } = openSessions({ sessions: [sessionFixture()] });

    const region = await screen.findByRole('region', { name: 'Preparation' });
    await user.type(within(region).getByRole('textbox', { name: 'New task' }), 'Print maps{Enter}Pick music{Enter}');
    await user.click(await within(region).findByRole('checkbox', { name: 'Print maps' }));

    await waitFor(() => expect(inputsOf(calls, 'changeSessionPrepTasks')).toHaveLength(3));
    expect(inputsOf(calls, 'changeSessionPrepTasks').at(-1)).toMatchObject({
      tasks: [
        { text: 'Print maps', isDone: true },
        { text: 'Pick music', isDone: false },
      ],
    });
    await waitFor(() => expect(within(region).getByRole('checkbox', { name: 'Print maps' })).toBeChecked());
  });

  it('plans scenes of the campaign and changes their order', async () => {
    const scene = (articleId: string, name: string) => ({ __typename: 'SessionScene', articleId, name });
    const { user, calls } = openSessions({
      sessions: [
        sessionFixture({
          plan: sessionPlanFixture({ expectedScenes: [scene('scene-1', 'The gate'), scene('scene-2', 'The vault')] }),
        }),
      ],
    });

    const region = await screen.findByRole('region', { name: 'Scenes' });
    await user.click(within(region).getByRole('button', { name: 'Move The vault up' }));
    await waitFor(() =>
      expect(inputsOf(calls, 'changeSessionScenes')).toEqual([
        { id: 'session-1', startSceneId: null, expectedSceneIds: ['scene-2', 'scene-1'] },
      ]),
    );

    await user.click(within(region).getByRole('button', { name: 'Start scene' }));
    expect(await screen.findByRole('option', { name: 'The gate' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Captain Vex' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('option', { name: 'The gate' }));
    await waitFor(() =>
      expect(inputsOf(calls, 'changeSessionScenes').at(-1)).toEqual({
        id: 'session-1',
        startSceneId: 'scene-1',
        expectedSceneIds: ['scene-2', 'scene-1'],
      }),
    );
  });

  it('lets the session play in another world', async () => {
    const { user, calls } = openSessions({ sessions: [sessionFixture()] });

    await user.click(await screen.findByRole('button', { name: 'The session plays in' }));
    await user.click(await screen.findByRole('option', { name: /Eberron/ }));

    expect(await screen.findByRole('link', { name: 'Open Eberron' })).toHaveAttribute('href', '/worlds/world-2');
    expect(inputsOf(calls, 'changeSessionGuestWorld')).toEqual([{ id: 'session-1', worldId: 'world-2' }]);
  });

  it('marks a session as played and deletes it with undo', async () => {
    const { user, calls } = openSessions({ sessions: [sessionFixture({ status: 'SCHEDULED', date: fridays[0] })] });

    await user.click(await screen.findByRole('button', { name: 'Mark as played' }));
    expect(await screen.findByRole('button', { name: 'Status: Played' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete Session 1' }));
    expect(await screen.findByText('No sessions yet')).toBeInTheDocument();
    const toast = screen.getByText('Deleted Session 1').closest('li')!;
    await user.click(within(toast).getByRole('button', { name: 'Undo' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Session 1' })).toBeInTheDocument();
    expect(inputsOf(calls, 'restoreSession')).toEqual([{ id: 'session-1' }]);
  });

  it('says when a session no longer exists', async () => {
    openSessions({}, '/session-9');

    expect(await screen.findByText('This session no longer exists')).toBeInTheDocument();
  });
});
