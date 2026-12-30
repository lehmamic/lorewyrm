import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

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
import { createTestPlatform } from '../../test/test-platform';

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
  const platform = createTestPlatform();
  const app = renderApp({
    platform,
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

  return { ...app, ...api, platform, campaign, user: userEvent.setup() };
}

const inputsOf = (calls: { name: string; input: unknown }[], name: string) =>
  calls.filter((call) => call.name === name).map(({ input }) => input);

const pageLoads = (fetchGraphQL: ReturnType<typeof openSessions>['fetchGraphQL']) =>
  vi.mocked(fetchGraphQL).mock.calls.filter(([{ query }]) => query.includes('query campaignSessionsPageQuery')).length;

const setTime = (local: string) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(local);
};

describe('CampaignSessionsPage', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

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

  it('does not load again when a tool opens or closes beside it', async () => {
    const { user, fetchGraphQL } = openSessions({ sessions: [sessionFixture()] });
    await screen.findByRole('list', { name: 'Upcoming' });
    const before = pageLoads(fetchGraphQL);

    await user.click(screen.getByRole('button', { name: 'Details' }));
    await screen.findByText('Nothing chosen yet');
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.getByText('Nothing chosen yet')).not.toBeVisible());

    expect(pageLoads(fetchGraphQL)).toBe(before);
    expect(before).toBeGreaterThan(0);
  });

  it('loads once more when a link leads to the open page while a tool is open', async () => {
    const { user, fetchGraphQL, router, campaign } = openSessions({ sessions: [sessionFixture()] });
    await screen.findByRole('list', { name: 'Upcoming' });
    await user.click(screen.getByRole('button', { name: 'Details' }));
    await screen.findByText('Nothing chosen yet');
    const before = pageLoads(fetchGraphQL);

    campaign.sessions = [sessionFixture({ title: 'The heist' })];
    await act(() => router.navigate('/campaigns/campaign-1/sessions/session-1'));

    expect(await screen.findByRole('heading', { level: 2, name: 'The heist' })).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.search).toBe('?tool=details'));
    expect(pageLoads(fetchGraphQL)).toBe(before + 1);
  });

  it('explains the status in a tooltip that opens with the keyboard', async () => {
    openSessions({ sessions: [sessionFixture({ status: 'SCHEDULED', date: fridays[0] })] });

    const status = await screen.findByRole('button', { name: 'Status: Scheduled' });
    status.focus();

    expect(await screen.findByRole('tooltip')).toHaveTextContent('The date is fixed.');
  });

  const newSession = { startSceneId: null, expectedSceneIds: [], prepTasks: [], guestWorldId: null };
  const findForm = () => screen.findByRole('form', { name: 'New session' });

  it('opens the form for a free date and creates the session only on request', async () => {
    const { user, calls, router, container } = openSessions({}, '');

    const free = await screen.findByRole('list', { name: 'Next free dates' });
    await user.click(within(free).getAllByRole('button', { name: /^Plan a session on/ })[1]!);

    const form = await findForm();
    expect(within(form).getByRole('textbox', { name: /^Title/ })).toHaveValue('Session 1');
    expect(within(form).getByRole('textbox', { name: /^Title/ })).toHaveFocus();
    expect(calls).toEqual([]);
    await expectNoAxeViolations(container);

    await user.click(within(form).getByRole('button', { name: 'Create' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Session 1' })).toBeInTheDocument();
    expect(inputsOf(calls, 'createSession')).toEqual([
      { campaignId: 'campaign-1', title: 'Session 1', date: '2099-01-09T19:00:00', ...newSession },
    ]);
    expect(router.state.location.pathname).toBe('/campaigns/campaign-1/sessions/session-1');
  });

  it('creates a session with everything from the form', async () => {
    const { user, calls } = openSessions({}, '');

    await user.click(await screen.findByRole('link', { name: 'New session' }));
    const form = await findForm();
    await user.clear(within(form).getByRole('textbox', { name: /^Title/ }));
    await user.type(within(form).getByRole('textbox', { name: /^Title/ }), 'The heist');
    await user.click(within(form).getByRole('button', { name: 'Start scene' }));
    await user.click(screen.getByRole('option', { name: 'The gate' }));
    await user.type(within(form).getByRole('textbox', { name: 'New task' }), 'Print the map{Enter}');
    expect(calls).toEqual([]);
    await user.type(within(form).getByRole('textbox', { name: 'New task' }), 'Buy snacks');
    await user.click(within(form).getByRole('button', { name: 'The session plays in' }));
    await user.click(await screen.findByRole('option', { name: /Eberron/ }));
    await user.click(within(form).getByRole('button', { name: 'Create' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'The heist' })).toBeInTheDocument();
    expect(calls).toMatchObject([
      {
        name: 'createSession',
        input: {
          title: 'The heist',
          startSceneId: 'scene-1',
          prepTasks: [
            { id: null, text: 'Print the map', isDone: false },
            { id: null, text: 'Buy snacks', isDone: false },
          ],
          guestWorldId: 'world-2',
        },
      },
    ]);
  });

  it('creates nothing on Cancel', async () => {
    const { user, calls, router } = openSessions({}, '/new?played=hide');

    await user.click(within(await findForm()).getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.queryByRole('form', { name: 'New session' })).not.toBeInTheDocument());
    expect(router.state.location).toMatchObject({
      pathname: '/campaigns/campaign-1/sessions',
      search: '?played=hide',
    });
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it('keeps the form from players', async () => {
    openSessions({ viewerRole: 'PLAYER', viewerCanEdit: false }, '/new');

    expect(await screen.findByRole('heading', { level: 1, name: 'Sessions' })).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'New session' })).not.toBeInTheDocument();
  });

  it('creates one session on a double click', async () => {
    const { calls } = openSessions({}, '/new');

    const button = within(await findForm()).getByRole('button', { name: 'Create' });
    fireEvent.click(button);
    fireEvent.click(button);

    expect(await screen.findByRole('heading', { level: 2, name: 'Session 1' })).toBeInTheDocument();
    expect(inputsOf(calls, 'createSession')).toHaveLength(1);
  });

  it('never creates a session on a free date that is over', async () => {
    setTime('2099-01-02T18:00:00');
    const { user, calls, campaign } = openSessions({}, '');

    const outdated = await screen.findByRole('button', { name: /^Plan a session on .*Jan 2, 2099/ });
    setTime('2099-01-02T20:00:00');
    campaign.freeSessionDates = fridays.slice(1);
    await user.click(outdated);

    await waitFor(() => expect(outdated).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: /^Plan a session on .*Jan 9, 2099/ })).toBeInTheDocument();
    expect(inputsOf(calls, 'createSession')).toEqual([]);
  });

  it('plans a new session on the next free date of a page that was left open', async () => {
    setTime('2099-01-02T18:00:00');
    const { user, calls, campaign } = openSessions({}, '');

    const open = await screen.findByRole('link', { name: 'New session' });
    setTime('2099-01-02T20:00:00');
    campaign.freeSessionDates = fridays.slice(1);
    await user.click(open);
    await user.click(within(await findForm()).getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(inputsOf(calls, 'createSession')).toMatchObject([{ date: fridays[1] }]));
  });

  it('renews outdated free dates when the tab becomes visible and keeps unsaved input', async () => {
    setTime('2099-01-02T18:00:00');
    const { user, campaign } = openSessions({ sessions: [sessionFixture()] });

    await user.type(await screen.findByRole('textbox', { name: 'New task' }), 'Print');
    setTime('2099-01-02T20:00:00');
    campaign.freeSessionDates = fridays.slice(1);
    fireEvent(document, new Event('visibilitychange'));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^Plan a session on .*Jan 2, 2099/ })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('textbox', { name: 'New task' })).toHaveValue('Print');
  });

  it('loads the free dates again for each of two changes in the same minute', async () => {
    setTime('2099-01-02T18:00:00');
    const { user, calls, campaign, fetchGraphQL } = openSessions({
      sessions: [sessionFixture({ status: 'SCHEDULED', date: fridays[0] })],
    });
    const markPlayed = await screen.findByRole('button', { name: 'Mark as played' });
    const fetchMock = vi.mocked(fetchGraphQL);
    const respond = fetchMock.getMockImplementation()!;
    const releases: (() => void)[] = [];
    fetchMock.mockImplementation(async (request) => {
      const response = await respond(request);

      if (request.query.includes('query campaignSessionsPageQuery')) {
        await new Promise<void>((resolve) => releases.push(resolve));
      }

      return response;
    });

    setTime('2099-01-02T20:00:00');
    campaign.freeSessionDates = fridays.slice(1);
    await user.click(markPlayed);
    await waitFor(() => expect(releases).toHaveLength(1));

    setTime('2099-01-02T20:00:01');
    campaign.freeSessionDates = fridays.slice(2);
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(inputsOf(calls, 'reopenPlayedSession')).toHaveLength(1));
    await waitFor(() => expect(releases).toHaveLength(2));
    await act(async () => releases.forEach((release) => release()));

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^Plan a session on .*Jan 9, 2099/ })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('button', { name: /^Plan a session on .*Jan 16, 2099/ })).toBeInTheDocument();
  });

  it('loads the open session again when it is navigated to once more', async () => {
    const { router, campaign } = openSessions({ sessions: [sessionFixture()] });

    expect(await screen.findByRole('heading', { level: 2, name: 'Session 1' })).toBeInTheDocument();
    campaign.sessions = [sessionFixture({ title: 'The heist' })];
    await act(() => router.navigate('/campaigns/campaign-1/sessions/session-1'));

    expect(await screen.findByRole('heading', { level: 2, name: 'The heist' })).toBeInTheDocument();
  });

  it('creates a draft when the campaign plays by arrangement', async () => {
    const { user, calls } = openSessions(
      { rhythm: { __typename: 'Rhythm', kind: 'BY_ARRANGEMENT', slots: [] }, freeSessionDates: [] },
      '',
    );

    await user.click(await screen.findByRole('link', { name: 'New session' }));
    await user.click(within(await findForm()).getByRole('button', { name: 'Create' }));

    expect(await screen.findByRole('button', { name: 'Status: Draft' })).toBeInTheDocument();
    expect(inputsOf(calls, 'createSession')).toEqual([
      { campaignId: 'campaign-1', title: 'Session 1', date: null, ...newSession },
    ]);
  });

  it('keeps hiding what was played when a session is created', async () => {
    const { user, router } = openSessions({}, '?played=hide');

    await user.click(await screen.findByRole('link', { name: 'New session' }));
    await user.click(within(await findForm()).getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1/sessions/session-1'));
    expect(router.state.location.search).toBe('?played=hide');
  });

  it('loads the marks again when the start scene of a played session changes', async () => {
    const { user, fetchGraphQL } = openSessions({
      sessions: [sessionFixture({ status: 'PLAYED', date: '2026-01-02T19:00:00' })],
    });
    const region = await screen.findByRole('region', { name: 'Scenes' });
    const before = pageLoads(fetchGraphQL);

    await user.click(within(region).getByRole('button', { name: 'Start scene' }));
    await user.click(screen.getByRole('option', { name: 'The gate' }));

    await waitFor(() => expect(pageLoads(fetchGraphQL)).toBeGreaterThan(before));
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
    await user.type(
      within(region).getByRole('textbox', { name: 'New task' }),
      '{Enter}Print maps{Enter}Pick music{Enter}',
    );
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

  it('keeps later tasks when a removal is undone after the session was reopened', async () => {
    const task = (taskId: string, text: string) => ({ __typename: 'PrepTask', taskId, text, isDone: false });
    const { user, calls, router } = openSessions({
      sessions: [
        sessionFixture({ plan: sessionPlanFixture({ prepTasks: [task('task-1', 'Print maps')] }) }),
        sessionFixture({ id: 'session-2', title: 'Session 2' }),
      ],
    });

    await user.click(await screen.findByRole('button', { name: 'Remove Print maps' }));
    await waitFor(() => expect(inputsOf(calls, 'changeSessionPrepTasks')).toHaveLength(1));
    await act(() => router.navigate('/campaigns/campaign-1/sessions/session-2'));
    expect(await screen.findByRole('heading', { level: 2, name: 'Session 2' })).toBeInTheDocument();
    await act(() => router.navigate('/campaigns/campaign-1/sessions/session-1'));
    expect(await screen.findByRole('heading', { level: 2, name: 'Session 1' })).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'New task' }), 'Pick music{Enter}');
    await waitFor(() => expect(inputsOf(calls, 'changeSessionPrepTasks')).toHaveLength(2));

    const toast = screen.getByText('Removed Print maps').closest('li')!;
    await user.click(within(toast).getByRole('button', { name: 'Undo' }));

    await waitFor(() =>
      expect(inputsOf(calls, 'changeSessionPrepTasks').at(-1)).toMatchObject({
        tasks: [{ text: 'Print maps' }, { text: 'Pick music' }],
      }),
    );
    expect(await screen.findByRole('checkbox', { name: 'Print maps' })).toBeInTheDocument();
  });

  it('keeps later scenes when a removal is undone after the session was reopened', async () => {
    const scene = (articleId: string, name: string) => ({ __typename: 'SessionScene', articleId, name });
    const { user, calls, router } = openSessions({
      sessions: [
        sessionFixture({ plan: sessionPlanFixture({ expectedScenes: [scene('scene-1', 'The gate')] }) }),
        sessionFixture({ id: 'session-2', title: 'Session 2' }),
      ],
    });

    await user.click(await screen.findByRole('button', { name: 'Remove The gate' }));
    await waitFor(() => expect(inputsOf(calls, 'changeSessionScenes')).toHaveLength(1));
    await act(() => router.navigate('/campaigns/campaign-1/sessions/session-2'));
    expect(await screen.findByRole('heading', { level: 2, name: 'Session 2' })).toBeInTheDocument();
    await act(() => router.navigate('/campaigns/campaign-1/sessions/session-1'));
    expect(await screen.findByRole('heading', { level: 2, name: 'Session 1' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add an expected scene' }));
    await user.click(await screen.findByRole('option', { name: 'The vault' }));
    await waitFor(() => expect(inputsOf(calls, 'changeSessionScenes')).toHaveLength(2));

    const toast = screen.getByText('Removed The gate').closest('li')!;
    await user.click(within(toast).getByRole('button', { name: 'Undo' }));

    await waitFor(() =>
      expect(inputsOf(calls, 'changeSessionScenes').at(-1)).toMatchObject({
        expectedSceneIds: ['scene-1', 'scene-2'],
      }),
    );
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

  it('puts the log before the preparation once it was played and keeps the log in progress', async () => {
    const { user } = openSessions(
      { sessions: [sessionFixture({ status: 'SCHEDULED', date: fridays[0] })] },
      '/session-1/logs/new',
    );
    const form = await screen.findByRole('form', { name: 'New game master log' });
    const orderOfLog = () =>
      screen
        .getByRole('complementary', { name: 'Preparation' })
        .compareDocumentPosition(screen.getByRole('region', { name: 'Session log' }));

    expect(orderOfLog()).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    await user.click(screen.getByRole('button', { name: 'Mark as played' }));
    expect(await screen.findByRole('button', { name: 'Status: Played' })).toBeInTheDocument();

    expect(orderOfLog()).toBe(Node.DOCUMENT_POSITION_PRECEDING);
    expect(screen.getByRole('form', { name: 'New game master log' })).toBe(form);
  });

  it('gives every member the date as a calendar file, as a button and as a command', async () => {
    const calendarFile = 'BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n';
    const { user, platform, container } = openSessions({
      viewerCanEdit: false,
      sessions: [
        sessionFixture({
          title: 'Heist: part 1',
          status: 'SCHEDULED',
          date: fridays[0],
          calendarFile,
          viewerCanEdit: false,
          plan: null,
          run: null,
        }),
      ],
    });
    const saved = { name: 'Heist part 1.ics', content: calendarFile, type: 'text/calendar;charset=utf-8' };

    await user.click(await screen.findByRole('button', { name: 'Add to calendar' }));
    await waitFor(() => expect(platform.files.save).toHaveBeenCalledExactlyOnceWith(saved));
    await expectNoAxeViolations(container);

    await user.keyboard('{Control>}{Shift>}P{/Shift}{/Control}');
    await user.type(await screen.findByRole('combobox'), 'Add session');
    await user.click(await screen.findByRole('option', { name: /Add session to calendar/ }));
    await waitFor(() => expect(platform.files.save).toHaveBeenCalledTimes(2));
  });

  it('saves no calendar file when the date is gone meanwhile, and offers none without a date', async () => {
    const { user, platform, campaign } = openSessions({
      sessions: [sessionFixture({ status: 'SCHEDULED', date: fridays[0], calendarFile: 'BEGIN:VCALENDAR' })],
    });
    const button = await screen.findByRole('button', { name: 'Add to calendar' });

    campaign.sessions = [sessionFixture()];
    await user.click(button);

    expect(await screen.findByText('Session 1 no longer has a date')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Add to calendar' })).not.toBeInTheDocument());
    expect(platform.files.save).not.toHaveBeenCalled();
  });

  it('says when a session no longer exists', async () => {
    openSessions({}, '/session-9');

    expect(await screen.findByText('This session no longer exists')).toBeInTheDocument();
  });
});

describe('played scenes in the preparation of a session', () => {
  const planned = (articleId: string, name: string) => ({ __typename: 'SessionScene', articleId, name });
  const scene = (id: string, name: string, isPlayed: boolean) =>
    articleFixture({ id, name, category: 'SCENE', isCampaignArticle: true, isPlayed });

  function openPreparation(path = '/session-1') {
    const campaign = campaignFixture({
      sessions: [
        sessionFixture({
          plan: sessionPlanFixture({
            startScene: planned('gate', 'The gate'),
            expectedScenes: [planned('vault', 'The vault'), planned('tower', 'The tower')],
          }),
        }),
        sessionFixture({ id: 'session-2', title: 'Session 2' }),
      ],
    });
    const articles = [
      scene('gate', 'The gate', true),
      scene('vault', 'The vault', true),
      scene('tower', 'The tower', false),
      scene('cellar', 'The cellar', true),
      scene('attic', 'The attic', false),
    ];
    const app = renderApp({
      path: `/campaigns/campaign-1/sessions${path}`,
      fetchGraphQL: createFixtureApi({ worlds: [worldFixture()], campaigns: [campaign], articles }),
    });
    return { ...app, user: userEvent.setup() };
  }

  const optionsNow = () => screen.getAllByRole('option').map((option) => option.textContent);

  it('marks the played scenes in the plan and in the pickers', async () => {
    const { user, container } = openPreparation();

    const region = await screen.findByRole('region', { name: 'Scenes' });
    const rows = within(within(region).getByRole('list', { name: 'Expected scenes' })).getAllByRole('listitem');
    expect(within(rows[0]!).getByText('Played')).toBeInTheDocument();
    expect(within(rows[1]!).queryByText('Played')).not.toBeInTheDocument();
    expect(within(region).getAllByText('Played')).toHaveLength(2);
    await expectNoAxeViolations(container);

    await user.click(within(region).getByRole('button', { name: 'Add an expected scene' }));
    expect(optionsNow()).toEqual(['The gate Played', 'The cellar Played', 'The attic']);
  });

  it('takes played scenes out of the pickers, never the chosen ones, and keeps that for other sessions', async () => {
    const { user, router } = openPreparation();
    const region = await screen.findByRole('region', { name: 'Scenes' });

    await user.click(within(region).getByRole('switch', { name: 'Hide played' }));

    await waitFor(() => expect(router.state.location.search).toBe('?played=hide'));
    expect(within(region).getByRole('link', { name: 'The vault' })).toBeInTheDocument();
    await user.click(within(region).getByRole('button', { name: 'Add an expected scene' }));
    expect(optionsNow()).toEqual(['The attic']);
    await user.keyboard('{Escape}');
    await user.click(within(region).getByRole('button', { name: 'Start scene' }));
    expect(optionsNow()).toEqual(['No start scene', 'The tower', 'The attic', 'The gate Played']);
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('link', { name: /Session 2/ }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Session 2' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?played=hide');
  });
});
