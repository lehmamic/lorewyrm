import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import {
  type CampaignFixture,
  campaignFixture,
  createFixtureApi,
  proposalFixture,
  sessionFixture,
  worldFixture,
} from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';
import { createSessionMutations } from '../../test/session-api';

const storageKey = 'dm-tool-sessions-view';
const sessionsPath = '/campaigns/campaign-1/sessions';
const weekly = {
  __typename: 'Rhythm',
  kind: 'WEEKLY',
  slots: [{ __typename: 'RhythmSlot', day: 'FRIDAY', time: '18:30:00', weeks: [] }],
};
const sessions = () => [
  sessionFixture({ id: 'played', title: 'The prologue', status: 'PLAYED', date: '2099-01-02T19:00:00' }),
  sessionFixture({ id: 'fixed', title: 'The escape', status: 'SCHEDULED', date: '2099-01-16T19:00:00' }),
  sessionFixture({
    id: 'poll',
    title: 'The vote',
    status: 'DATE_POLL',
    proposals: [
      proposalFixture({ proposalId: 'p1', date: '2099-01-23T19:00:00' }),
      proposalFixture({ proposalId: 'p2', date: '2099-02-06T19:00:00' }),
    ],
  }),
  sessionFixture({ id: 'draft', title: 'The idea' }),
];

function openSessions(search = '', overrides: Parameters<typeof campaignFixture>[0] = {}) {
  const campaign: CampaignFixture = campaignFixture({
    rhythm: weekly,
    freeSessionDates: ['2099-01-30T18:30:00'],
    sessions: sessions(),
    ...overrides,
  });
  const api = createSessionMutations(campaign);
  const app = renderApp({
    path: `${sessionsPath}${search}`,
    fetchGraphQL: createFixtureApi({ worlds: [worldFixture()], campaigns: [campaign], onMutation: api.onMutation }),
  });

  return { ...app, ...api, user: userEvent.setup() };
}

const sheet = (month = 'January 2099') => screen.findByRole('table', { name: month });
const addOn = (day: string) => screen.queryByRole('button', { name: `New session on ${day}` });

describe('CampaignSessionsPage as a calendar', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime('2099-01-13T10:00:00');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('switches to the calendar, keeps that in the address and remembers it', async () => {
    const first = openSessions();

    await first.user.click(await screen.findByRole('radio', { name: 'Calendar' }));

    expect(await sheet()).toBeInTheDocument();
    expect(first.router.state.location.search).toBe('?view=calendar');
    first.unmount();

    const second = openSessions();

    expect(await sheet()).toBeInTheDocument();
    await waitFor(() => expect(second.router.state.location.search).toBe('?view=calendar'));
    await second.user.click(screen.getByRole('radio', { name: 'List' }));
    expect(await screen.findByRole('list', { name: 'Upcoming' })).toBeInTheDocument();
    expect(second.router.state.location.search).toBe('?view=list');
    expect(window.localStorage.getItem(storageKey)).toBe('list');
  });

  it('keeps the own choice when a shared link shows the other view', async () => {
    window.localStorage.setItem(storageKey, 'list');

    openSessions('?view=calendar');

    expect(await sheet()).toBeInTheDocument();
    expect(window.localStorage.getItem(storageKey)).toBe('list');
  });

  it('falls back to the list and the current month for values it does not know', async () => {
    window.localStorage.setItem(storageKey, '{"broken');
    const { user, router } = openSessions('?month=2099-13');

    await screen.findByRole('list', { name: 'Upcoming' });
    expect(router.state.location.search).toBe('?month=2099-13');
    await user.click(screen.getByRole('radio', { name: 'Calendar' }));

    expect(await sheet()).toBeInTheDocument();
  });

  it('shows dated sessions and every proposal of a poll, and what has no date beside them', async () => {
    const { container } = openSessions('?view=calendar');
    const table = await sheet();

    expect(
      within(table)
        .getAllByRole('link')
        .map((link) => link.getAttribute('aria-label')),
    ).toEqual([
      '07:00 PM The prologue, Played, Fri, Jan 2, 2099',
      '07:00 PM The escape, Scheduled, Fri, Jan 16, 2099',
      '07:00 PM The vote, Date poll, Fri, Jan 23, 2099',
    ]);
    expect(
      within(screen.getByRole('list', { name: 'Without a date' }))
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual([expect.stringContaining('The idea')]);
    // The list is for phones only, so it is hidden at the width of the test.
    const listed = screen.getByRole('list', { name: 'Sessions in January 2099', hidden: true });
    expect(within(listed).getAllByRole('link', { hidden: true })).toHaveLength(3);
    await expectNoAxeViolations(container);
  });

  it('opens a session and comes back to the same month', async () => {
    const { user, router } = openSessions('?view=calendar');
    await sheet();

    await user.click(screen.getByRole('button', { name: 'Next month' }));
    const table = await sheet('February 2099');
    await user.click(within(table).getByRole('link', { name: /The vote, .*Feb 6/ }));
    expect(await screen.findByRole('heading', { level: 2, name: 'The vote' })).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'February 2099' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Back to the calendar' }));

    expect(await sheet('February 2099')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?view=calendar&month=2099-02');
  });

  it('shows the month of the open session when the calendar is chosen, and offers the switch only there', async () => {
    const later = sessionFixture({ title: 'Later', status: 'SCHEDULED', date: '2099-03-06T19:00:00' });
    const { user, router } = openSessions('/session-1', { sessions: [later] });

    await user.click(await screen.findByRole('radio', { name: 'Calendar' }));

    expect(await sheet('March 2099')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(sessionsPath);
    await user.click(within(screen.getByRole('table')).getByRole('link', { name: /Later/ }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Later' })).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'List' })).not.toBeInTheDocument();
  });

  it('goes back to the list after a switch to the calendar', async () => {
    const { user, router } = openSessions();

    await user.click(await screen.findByRole('radio', { name: 'Calendar' }));
    await sheet();
    await act(() => router.navigate(-1));

    expect(await screen.findByRole('list', { name: 'Upcoming' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?view=list');
  });

  it('goes back to the open session after a switch to the calendar', async () => {
    const { user, router } = openSessions('/fixed');

    await user.click(await screen.findByRole('radio', { name: 'Calendar' }));
    await sheet();
    await act(() => router.navigate(-1));

    expect(await screen.findByRole('heading', { level: 2, name: 'The escape' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`${sessionsPath}/fixed`);
    expect(screen.getByRole('list', { name: 'Upcoming' })).toBeInTheDocument();
  });

  it('keeps the focus on the switch', async () => {
    const { user } = openSessions();

    await user.click(await screen.findByRole('radio', { name: 'Calendar' }));
    await sheet();
    expect(screen.getByRole('radio', { name: 'Calendar' })).toHaveFocus();

    await user.click(screen.getByRole('radio', { name: 'List' }));
    await screen.findByRole('list', { name: 'Upcoming' });
    expect(screen.getByRole('radio', { name: 'List' })).toHaveFocus();
  });

  it('goes back to the month of a session outside the shown month', async () => {
    const { user } = openSessions('/later?view=calendar', {
      sessions: [sessionFixture({ id: 'later', title: 'Later', status: 'SCHEDULED', date: '2099-07-03T19:00:00' })],
    });

    await user.click(await screen.findByRole('link', { name: 'Back to the calendar' }));

    expect(await sheet('July 2099')).toBeInTheDocument();
  });

  it('offers today only while its usual time is still to come', async () => {
    vi.setSystemTime('2099-01-13T21:00:00');
    openSessions('?view=calendar');
    await sheet();

    expect(addOn('Tue, Jan 13, 2099')).not.toBeInTheDocument();
    expect(addOn('Wed, Jan 14, 2099')).toBeInTheDocument();
  });

  it('opens the form of a new session on a free day at the usual time', async () => {
    const { user, calls, router } = openSessions('?view=calendar&month=2099-02');
    await sheet('February 2099');

    await user.click(addOn('Thu, Feb 5, 2099')!);
    const form = await screen.findByRole('form', { name: 'New session' });
    expect(calls).toEqual([]);
    await user.click(within(form).getByRole('button', { name: 'Create' }));

    expect(await screen.findByRole('link', { name: 'Back to the calendar' })).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).not.toBe(`${sessionsPath}/new`));
    expect(router.state.location.search).toBe('?view=calendar&month=2099-02');
    expect(calls.filter((call) => call.name === 'createSession').at(-1)!.input).toMatchObject({
      date: '2099-02-05T18:30:00',
    });
  });

  it('goes back to the month when the form is cancelled', async () => {
    const { user, router } = openSessions('?view=calendar&month=2099-02');
    await sheet('February 2099');

    await user.click(addOn('Thu, Feb 5, 2099')!);
    await user.click(await screen.findByRole('button', { name: 'Cancel' }));

    expect(await sheet('February 2099')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?view=calendar&month=2099-02');
  });

  it('asks before the switch to the calendar discards a new session', async () => {
    const { user, router } = openSessions('/new?view=list');

    await user.type(await screen.findByRole('textbox', { name: /^Title/ }), ' of the storm');
    await user.click(screen.getByRole('radio', { name: 'Calendar' }));
    await user.click(await screen.findByRole('button', { name: 'Keep editing' }));

    expect(screen.getByRole('textbox', { name: /^Title/ })).toHaveValue('Session 5 of the storm');
    expect(router.state.location.pathname).toBe(`${sessionsPath}/new`);
  });

  it('offers no new session on past and occupied days', async () => {
    openSessions('?view=calendar');
    await sheet();

    expect(addOn('Mon, Jan 12, 2099')).not.toBeInTheDocument();
    expect(addOn('Tue, Jan 13, 2099')).toBeInTheDocument();
    expect(addOn('Fri, Jan 16, 2099')).not.toBeInTheDocument();
    expect(addOn('Fri, Jan 23, 2099')).not.toBeInTheDocument();
  });

  it('offers a player no new session at all', async () => {
    openSessions('?view=calendar', { viewerRole: 'PLAYER', viewerCanEdit: false });
    await sheet();

    expect(screen.queryByRole('button', { name: /^New session/ })).not.toBeInTheDocument();
  });
});
