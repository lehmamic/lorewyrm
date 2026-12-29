import { useLingui } from '@lingui/react/macro';
import { startTransition, useCallback, useEffect, useEffectEvent, useState } from 'react';
import { fetchQuery, graphql, useLazyLoadQuery, useRelayEnvironment } from 'react-relay';

import { useErrorToast } from '../feedback/use-error-toast';
import { useUndoToast } from '../feedback/use-undo-toast';
import type {
  useNotificationCenterQuery,
  useNotificationCenterQuery$data,
} from './__generated__/useNotificationCenterQuery.graphql';
import { useDeleteNotificationsMutation } from './use-delete-notifications-mutation';
import { useMarkNotificationsReadMutation } from './use-mark-notifications-read-mutation';
import { useRestoreNotificationsMutation } from './use-restore-notifications-mutation';

export const notificationRefreshInterval = 60_000;
export const notificationPageSize = 30;

const centerQuery = graphql`
  query useNotificationCenterQuery($count: Int!) {
    notificationCenter(count: $count) {
      totalCount
      unreadCount
      notifications {
        id
        kind
        actorName
        date
        createdAt
        isRead
        campaign {
          campaignId
          name
        }
        session {
          sessionId
          title
          isDeleted
        }
      }
    }
  }
`;

type Center = useNotificationCenterQuery$data['notificationCenter'];
export type CenterNotification = Center['notifications'][number];

const none: ReadonlySet<string> = new Set();

export function useNotificationCenter(openSessionId: string | null) {
  const { t } = useLingui();
  const environment = useRelayEnvironment();
  const showError = useErrorToast();
  const showUndo = useUndoToast();
  const { execute: markRead } = useMarkNotificationsReadMutation();
  const { execute: deleteNotifications } = useDeleteNotificationsMutation();
  const { execute: restoreNotifications } = useRestoreNotificationsMutation();
  const [isOpen, setIsOpen] = useState(false);
  const [count, setCount] = useState(notificationPageSize);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [newIds, setNewIds] = useState(none);
  const [hiddenIds, setHiddenIds] = useState(none);

  const { notificationCenter: center } = useLazyLoadQuery<useNotificationCenterQuery>(
    centerQuery,
    { count },
    { fetchPolicy: count === notificationPageSize ? 'store-and-network' : 'store-or-network' },
  );

  const load = useCallback(
    async (size: number): Promise<Center> => {
      const response = await fetchQuery<useNotificationCenterQuery>(environment, centerQuery, {
        count: size,
      }).toPromise();
      if (!response) {
        throw new Error('The notifications were not loaded.');
      }
      return response.notificationCenter;
    },
    [environment],
  );

  const markSeen = async ({ notifications, unreadCount }: Center) => {
    const unread = notifications.filter(({ isRead }) => !isRead);
    const hasNewsOfSession =
      unread.length < unreadCount || unread.some(({ session }) => session.sessionId === openSessionId);

    if (unreadCount === 0 || !(isOpen || (openSessionId && hasNewsOfSession))) {
      return;
    }
    if (isOpen) {
      setNewIds((current) => new Set([...current, ...unread.map(({ id }) => id)]));
    }
    await markRead({ input: isOpen ? {} : { sessionId: openSessionId } });
    await load(count);
  };

  const catchUp = useEffectEvent(() => {
    load(count)
      .then(markSeen)
      .catch(() => undefined);
  });
  const readOpenSession = useEffectEvent(() => {
    markSeen(center).catch(() => undefined);
  });

  useEffect(() => {
    const catchUpWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        catchUp();
      }
    };
    const timer = window.setInterval(catchUpWhenVisible, notificationRefreshInterval);
    document.addEventListener('visibilitychange', catchUpWhenVisible);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', catchUpWhenVisible);
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      catchUp();
    }
  }, [isOpen]);

  useEffect(() => {
    if (openSessionId) {
      readOpenSession();
    }
  }, [openSessionId]);

  const setOpen = useCallback((next: boolean) => {
    setIsOpen(next);
    if (next) {
      setNewIds(none);
    }
  }, []);

  const showMore = () => {
    const size = count + notificationPageSize;
    setIsLoadingMore(true);
    load(size)
      .then(() => startTransition(() => setCount(size)))
      .catch(showError)
      .finally(() => setIsLoadingMore(false));
  };

  const hide = (ids: readonly string[]) => setHiddenIds((current) => new Set([...current, ...ids]));
  const unhide = (ids: readonly string[]) =>
    setHiddenIds((current) => new Set([...current].filter((id) => !ids.includes(id))));

  const restore = async (ids: readonly string[]) => {
    await restoreNotifications({ input: { ids } });
    unhide(ids);
    await load(count).catch(() => undefined);
  };

  const remove = async (ids: readonly string[] | null) => {
    const removed = ids ?? center.notifications.map(({ id }) => id);
    hide(removed);

    try {
      const { deleteNotifications: payload } = await deleteNotifications({ input: { ids } });
      const deleted = payload.notificationIds ?? [];
      if (deleted.length > 0) {
        showUndo({
          title: ids ? t`Deleted the notification` : t`Deleted all notifications`,
          onUndo: () => void restore(deleted).catch(showError),
        });
      }
    } catch (error) {
      unhide(removed);
      showError(error);
      return;
    }

    await load(count).then(
      () => unhide(removed),
      () => undefined,
    );
  };

  return {
    isOpen,
    setOpen,
    unreadCount: center.unreadCount,
    notifications: center.notifications.filter(({ id }) => !hiddenIds.has(id)),
    hasMore: center.totalCount > center.notifications.length,
    isNew: ({ id, isRead }: CenterNotification) => !isRead || newIds.has(id),
    isLoadingMore,
    showMore,
    remove: (id: string) => void remove([id]),
    removeAll: () => void remove(null),
  };
}
