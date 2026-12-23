import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { campaignFixture, createFixtureApi, notificationFixture, sessionFixture } from '../test/api-fixtures';
import { renderApp } from '../test/render-app';
import { notificationRefreshInterval } from './notification-bell';

const fixed = notificationFixture({
  id: 'notification-2',
  kind: 'DATE_FIXED',
  date: '2099-01-02T19:00:00',
  isRead: true,
});

function openApp(notifications = [notificationFixture(), fixed]) {
  const onMutation = vi.fn((_name: string, variables: Record<string, unknown>) => {
    const { ids } = variables.input as { ids: string[] | null };
    return {
      markNotificationsRead: {
        notifications: notifications
          .filter(({ id }) => !ids || ids.includes(id))
          .map((notification) => ({ ...notification, isRead: true })),
        errors: null,
      },
    };
  });
  const fetchGraphQL = createFixtureApi({
    campaigns: [campaignFixture({ sessions: [sessionFixture()] })],
    notifications,
    onMutation,
  });

  return { ...renderApp({ path: '/settings/profile', fetchGraphQL }), onMutation, user: userEvent.setup() };
}

describe('NotificationBell', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts the unread notifications and lists them', async () => {
    const { user, baseElement } = openApp();

    await user.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }));

    const panel = await screen.findByRole('dialog', { name: 'Notifications' });
    expect(
      within(panel).getByRole('button', { name: /Hanna started a date poll for Session 1.*unread/ }),
    ).toBeVisible();
    expect(within(panel).getByRole('button', { name: /Session 1 takes place on .*Jan 2, 2099/ })).toBeVisible();
    await expectNoAxeViolations(baseElement);
  });

  it('opens the session and marks the notification as read', async () => {
    const { user, onMutation, router } = openApp();

    await user.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }));
    await user.click(await screen.findByRole('button', { name: /started a date poll/ }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Session 1' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/campaigns/campaign-1/sessions/session-1');
    expect(onMutation).toHaveBeenCalledWith(expect.any(String), { input: { ids: ['notification-1'] } });
    expect(await screen.findByRole('button', { name: 'Notifications' })).toBeInTheDocument();
  });

  it('marks everything as read', async () => {
    const { user, onMutation } = openApp();

    await user.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }));
    await user.click(await screen.findByRole('button', { name: 'Mark all as read' }));

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Mark all as read' })).not.toBeInTheDocument());
    expect(onMutation).toHaveBeenCalledWith(expect.any(String), { input: { ids: null } });
  });

  it('refreshes while the page is visible', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['setInterval', 'clearInterval'] });
    const notifications = [fixed];
    openApp(notifications);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Notifications' })).toBeEnabled());

    notifications.push(notificationFixture());
    act(() => void vi.advanceTimersByTime(notificationRefreshInterval));

    expect(await screen.findByRole('button', { name: 'Notifications, 1 unread' })).toBeInTheDocument();
  });

  it('keeps the app usable when the notifications cannot be loaded', async () => {
    const working = createFixtureApi();
    renderApp({
      path: '/settings/profile',
      fetchGraphQL: (request) =>
        request.query?.includes('notificationBellQuery') ? Promise.reject(new Error('offline')) : working(request),
    });

    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Notifications' })).toBeDisabled();
  });
});
