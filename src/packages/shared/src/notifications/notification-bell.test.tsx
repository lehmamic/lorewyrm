import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import {
  campaignFixture,
  createFixtureApi,
  type NotificationFixture,
  notificationFixture,
  sessionFixture,
} from '../test/api-fixtures';
import { findUndoButton } from '../test/find-undo-button';
import { renderApp } from '../test/render-app';
import { notificationRefreshInterval } from './use-notification-center';

type Input = { ids?: string[] | null; sessionId?: string | null };

const poll = notificationFixture();
const fixed = notificationFixture({
  id: 'notification-2',
  kind: 'DATE_FIXED',
  date: '2099-01-02T19:00:00',
  isRead: true,
});
const otherSession = notificationFixture({
  id: 'notification-3',
  session: { __typename: 'NotificationSession', sessionId: 'session-2', title: 'Session 2', isDeleted: false },
});

function createNotificationServer(initial: NotificationFixture[]) {
  const notifications = [...initial];
  const deleted = new Map<string, NotificationFixture>();
  const failures = new Set<string>();
  const calls: { name: string; input: Input }[] = [];

  const take = (ids: string[]) => {
    const taken = notifications.filter(({ id }) => ids.includes(id));
    taken.forEach((notification) => {
      deleted.set(notification.id, notification);
      notifications.splice(notifications.indexOf(notification), 1);
    });
    return taken.map(({ id }) => id);
  };

  const onMutation = (operation: string, variables: Record<string, unknown>) => {
    const name = operation.replace(/^use|Mutation$/g, '');
    const input = variables.input as Input;
    calls.push({ name, input });
    if (failures.has(name)) {
      throw new Error('offline');
    }

    switch (name) {
      case 'MarkNotificationsRead':
        notifications.forEach((notification, index) => {
          if (!input.sessionId || notification.session.sessionId === input.sessionId) {
            notifications[index] = { ...notification, isRead: true };
          }
        });
        return { markNotificationsRead: { errors: null } };
      case 'DeleteNotifications':
        return {
          deleteNotifications: { notificationIds: take(input.ids ?? notifications.map(({ id }) => id)), errors: null },
        };
      case 'RestoreNotifications':
        notifications.push(...input.ids!.map((id) => deleted.get(id)!));
        return { restoreNotifications: { notificationIds: input.ids, errors: null } };
      default:
        return undefined;
    }
  };

  const callsOf = (name: string) => calls.filter((call) => call.name === name).map(({ input }) => input);

  return { notifications, failures, onMutation, callsOf };
}

function openApp({ notifications = [poll, fixed], path = '/settings/profile' } = {}) {
  const server = createNotificationServer(notifications);
  const fetchGraphQL = createFixtureApi({
    campaigns: [campaignFixture({ sessions: [sessionFixture()] })],
    notifications: server.notifications,
    onMutation: server.onMutation,
  });

  return { ...renderApp({ path, fetchGraphQL }), fetchGraphQL, server, user: userEvent.setup() };
}

async function bell(name: string | RegExp = /^Notifications/) {
  await waitFor(() => expect(screen.getByRole('button', { name })).toBeEnabled());
  return screen.getByRole('button', { name });
}
const center = () => screen.findByRole('dialog', { name: 'Notifications' });

function pass(milliseconds: number) {
  act(() => void vi.advanceTimersByTime(milliseconds));
}

describe('NotificationBell', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts the unread notifications and lists them', async () => {
    const { user, baseElement } = openApp();

    await user.click(await bell('Notifications, 1 unread'));

    const panel = await center();
    expect(panel).toHaveFocus();
    expect(
      within(panel).getByRole('button', { name: /^Hanna started a date poll for Session 1 \(new\)/ }),
    ).toBeVisible();
    expect(within(panel).getByRole('button', { name: /^Session 1 takes place on .*Jan 2, 2099/ })).toBeVisible();
    await expectNoAxeViolations(baseElement);
  });

  it('reads everything when it is opened and shows what is new until it closes', async () => {
    const { user, server } = openApp();

    await user.click(await bell('Notifications, 1 unread'));

    expect(await bell('Notifications')).toBeInTheDocument();
    expect(server.callsOf('MarkNotificationsRead')).toEqual([{}]);
    expect(within(await center()).getByRole('button', { name: /^Hanna started .* \(new\)/ })).toBeVisible();

    await user.keyboard('{Escape}');
    await user.click(await bell('Notifications'));

    const row = await within(await center()).findByRole('button', { name: /^Hanna started/ });
    expect(row).not.toHaveAccessibleName(/\(new\)/);
    expect(server.callsOf('MarkNotificationsRead')).toHaveLength(1);
  });

  it('reads news that arrives while it is open and tries again after a failure', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setInterval', 'clearInterval'] });
    const { user, server } = openApp({ notifications: [fixed] });
    await user.click(await bell('Notifications'));
    server.failures.add('MarkNotificationsRead');
    server.notifications.unshift(poll);

    pass(notificationRefreshInterval);
    expect(await bell('Notifications, 1 unread')).toBeInTheDocument();
    await waitFor(() => expect(server.callsOf('MarkNotificationsRead')).toHaveLength(1));
    expect(screen.queryByText('That did not work')).not.toBeInTheDocument();

    server.failures.clear();
    pass(notificationRefreshInterval);
    expect(await bell('Notifications')).toBeInTheDocument();
    expect(within(await center()).getByRole('button', { name: /^Hanna started .* \(new\)/ })).toBeVisible();
  });

  it('opens the session of a notification', async () => {
    const { user, router } = openApp();

    await user.click(await bell());
    await user.click(await screen.findByRole('button', { name: /^Hanna started a date poll/ }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Session 1' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/campaigns/campaign-1/sessions/session-1');
    expect(screen.queryByRole('dialog', { name: 'Notifications' })).not.toBeInTheDocument();
  });

  it('opens the sessions of the campaign when the session is deleted', async () => {
    const { user, router } = openApp({
      notifications: [
        notificationFixture({ kind: 'SESSION_CANCELLED', session: { ...poll.session, isDeleted: true } }),
      ],
    });

    await user.click(await bell());
    await user.click(await screen.findByRole('button', { name: /^Session 1 is cancelled/ }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1/sessions'));
  });

  it.each(['/campaigns/campaign-1/sessions/session-1', '/campaigns/campaign-1/sessions/session-1/run'])(
    'reads the news of a session on %s and leaves the others',
    async (path) => {
      const { server } = openApp({ notifications: [poll, otherSession], path });

      expect(await bell('Notifications, 1 unread')).toBeInTheDocument();
      expect(server.callsOf('MarkNotificationsRead')).toEqual([{ sessionId: 'session-1' }]);
    },
  );

  it.each(['/campaigns/campaign-1/sessions/session-1', '/campaigns/campaign-1/sessions/new'])(
    'marks nothing on %s when only another session has news',
    async (path) => {
      vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setInterval', 'clearInterval'] });
      const { server, fetchGraphQL } = openApp({ notifications: [otherSession], path });
      const loads = () => fetchGraphQL.mock.calls.filter(([{ query }]) => query.includes('notificationCenter')).length;
      await bell('Notifications, 1 unread');
      const before = loads();

      pass(notificationRefreshInterval);

      await waitFor(() => expect(loads()).toBe(before + 1));
      expect(server.callsOf('MarkNotificationsRead')).toEqual([]);
    },
  );

  it('reads news about a session that is opened before the news was loaded', async () => {
    const { router, server } = openApp({ notifications: [] });
    await bell('Notifications');
    server.notifications.push(poll);

    await act(() => router.navigate('/campaigns/campaign-1/sessions/session-1'));

    await waitFor(() => expect(server.callsOf('MarkNotificationsRead')).toEqual([{ sessionId: 'session-1' }]));
  });

  it('reads news about the open session when it arrives', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setInterval', 'clearInterval'] });
    const { server } = openApp({ notifications: [], path: '/campaigns/campaign-1/sessions/session-1' });
    await bell('Notifications');
    server.notifications.push(poll);

    pass(notificationRefreshInterval);

    await waitFor(() => expect(server.callsOf('MarkNotificationsRead')).toEqual([{ sessionId: 'session-1' }]));
    expect(await bell('Notifications')).toBeInTheDocument();
  });

  it.each([
    ['SESSION_CREATED', '2099-01-02T19:00:00', /^New session: Session 1 on .*Jan 2, 2099/],
    ['SESSION_MOVED', '2099-01-02T19:00:00', /^Session 1 has moved to .*Jan 2, 2099/],
    ['SESSION_CANCELLED', '2099-01-02T19:00:00', /^Session 1 on .*Jan 2, 2099.* is cancelled/],
    ['SESSION_CANCELLED', null, /^Session 1 is cancelled/],
    ['DATE_PROPOSED', '2099-01-02T19:00:00', /^Hanna proposed .*Jan 2, 2099.* for Session 1/],
    ['SOMETHING_LATER', '2099-01-02T19:00:00', /^Session 1 ?The Sunken Crown/],
  ])('says what a notification of the kind %s with the date %s means', async (kind, date, name) => {
    const { user } = openApp({ notifications: [notificationFixture({ kind, date, isRead: true })] });

    await user.click(await bell());

    expect(await screen.findByRole('button', { name })).toBeVisible();
  });

  const secretOf = (character: Record<string, unknown> = {}) =>
    notificationFixture({
      kind: 'SECRET_RELEASED',
      session: { ...poll.session, sessionId: 'stand-in', title: 'Aria', isDeleted: true },
      character: {
        __typename: 'NotificationCharacter',
        characterId: 'character-1',
        name: 'Aria',
        isDeleted: false,
        ...character,
      },
    });

  it.each([
    ['Aria', /^Hanna shared a secret of Aria with you/],
    [null, /^Hanna shared a secret of Unnamed character with you/],
  ])('says whose secret was shared when the character is called %s', async (characterName, name) => {
    const { user } = openApp({ notifications: [secretOf({ name: characterName })] });

    await user.click(await bell());

    expect(await screen.findByRole('button', { name })).toBeVisible();
  });

  it.each([
    [false, '/campaigns/campaign-1/characters/character-1?section=_secrets'],
    [true, '/campaigns/campaign-1/characters'],
  ])('opens the character of a shared secret, deleted: %s', async (isDeleted, target) => {
    const { user, router } = openApp({ notifications: [secretOf({ isDeleted })] });
    const visited: string[] = [];
    router.subscribe(({ location }) => visited.push(`${location.pathname}${location.search}`));

    await user.click(await bell());
    await user.click(await screen.findByRole('button', { name: /^Hanna shared a secret/ }));

    await waitFor(() => expect(visited).toContain(target));
  });

  it('deletes one notification, keeps the focus in the list and brings it back', async () => {
    const { user, server } = openApp();
    await user.click(await bell());

    await user.click(
      await screen.findByRole('button', { name: 'Delete notification: Hanna started a date poll for Session 1' }),
    );

    const panel = await center();
    expect(within(panel).queryByRole('button', { name: /^Hanna started/ })).not.toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: /^Delete notification: Session 1 takes place/ })).toHaveFocus();
    expect(await screen.findByText('Deleted the notification')).toBeInTheDocument();
    expect(server.callsOf('DeleteNotifications')).toEqual([{ ids: ['notification-1'] }]);

    await user.click(await findUndoButton());

    expect(await within(await center()).findByRole('button', { name: /^Hanna started/ })).toBeVisible();
    expect(server.callsOf('RestoreNotifications')).toEqual([{ ids: ['notification-1'] }]);
  });

  it('deletes all notifications and brings them back', async () => {
    const { user, server, baseElement } = openApp();
    await user.click(await bell());

    await user.click(await screen.findByRole('button', { name: 'Delete all' }));

    const panel = await center();
    expect(within(panel).getByText(/^You have no notifications/)).toBeVisible();
    expect(within(panel).queryByRole('button', { name: 'Delete all' })).not.toBeInTheDocument();
    expect(panel).toHaveFocus();
    expect(await screen.findByText('Deleted all notifications')).toBeInTheDocument();
    expect(server.callsOf('DeleteNotifications')).toEqual([{ ids: null }]);
    await expectNoAxeViolations(baseElement);

    await user.click(await findUndoButton());

    expect(await within(await center()).findAllByRole('button', { name: /^Delete notification/ })).toHaveLength(2);
  });

  it('shows a notification again that could not be deleted', async () => {
    const { user, server } = openApp({ notifications: [fixed] });
    server.failures.add('DeleteNotifications');
    await user.click(await bell());

    await user.click(await screen.findByRole('button', { name: /^Delete notification/ }));

    expect(await screen.findByText('That did not work')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /^Delete notification/ })).toBeVisible();
  });

  it('shows more until everything is there', async () => {
    const notifications = Array.from({ length: 35 }, (_, index) =>
      notificationFixture({ id: `notification-${index}`, isRead: true }),
    );
    const { user } = openApp({ notifications });
    await user.click(await bell());
    const rows = async () => within(await center()).getAllByRole('button', { name: /^Delete notification/ });
    expect(await rows()).toHaveLength(30);

    await user.click(screen.getByRole('button', { name: 'Show more' }));

    await waitFor(async () => expect(await rows()).toHaveLength(35));
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
  });

  it('leads to the settings and closes', async () => {
    const { user, router } = openApp();
    await user.click(await bell());

    await user.click(await screen.findByRole('link', { name: 'Notification settings' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/settings/notifications'));
    expect(screen.queryByRole('dialog', { name: 'Notifications' })).not.toBeInTheDocument();
  });

  it('opens from the command bar', async () => {
    const { user } = openApp();
    await bell();

    await user.click(screen.getByRole('button', { name: 'Search and commands' }));
    await user.type(await screen.findByRole('combobox'), '>Show notifications');
    await user.click(await screen.findByRole('option', { name: /Show notifications/ }));

    await waitFor(() => expect(screen.queryByRole('combobox')).not.toBeInTheDocument());
    expect(await center()).toBeVisible();
  });

  it('refreshes while the page is visible', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setInterval', 'clearInterval'] });
    const { server } = openApp({ notifications: [fixed] });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Notifications' })).toBeEnabled());

    server.notifications.push(poll);
    pass(notificationRefreshInterval);

    expect(await bell('Notifications, 1 unread')).toBeInTheDocument();
    expect(server.callsOf('MarkNotificationsRead')).toEqual([]);
  });

  it('keeps the app usable when the notifications cannot be loaded', async () => {
    const working = createFixtureApi();
    renderApp({
      path: '/settings/profile',
      fetchGraphQL: (request) =>
        request.query?.includes('notificationCenter') ? Promise.reject(new Error('offline')) : working(request),
    });

    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Notifications' })).toBeDisabled();
  });
});
