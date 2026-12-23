import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { Bell } from 'lucide-react';
import { type ComponentProps, useCallback, useEffect, useState } from 'react';
import { fetchQuery, graphql, useLazyLoadQuery, useRelayEnvironment } from 'react-relay';
import { useNavigate } from 'react-router';

import {
  Button,
  ButtonVariant,
  ControlSize,
  CountBadge,
  Heading,
  HeadingSize,
  IconButton,
  Popover,
  PopoverContent,
  PopoverTrigger,
  StatusDot,
  Tone,
  VisuallyHidden,
} from '@lorewyrm/design-system';

import { useErrorToast } from '../feedback/use-error-toast';
import { useDateFormat } from '../i18n/format-date';
import { QueryBoundary } from '../relay/query-boundary';
import { parseInstant } from '../relay/scalars';
import { campaignSessionsPath } from '../routing/app-path';
import type { notificationBellQuery } from './__generated__/notificationBellQuery.graphql';
import {
  NotificationButton,
  NotificationHeader,
  NotificationHint,
  NotificationItems,
  NotificationMeta,
  NotificationPanel,
  NotificationText,
} from './notification-bell.styled';
import { useMarkNotificationsReadMutation } from './use-mark-notifications-read-mutation';
import { useNotificationText } from './use-notification-text';

export const notificationRefreshInterval = 60_000;

const notificationsQuery = graphql`
  query notificationBellQuery {
    myNotifications {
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
      }
    }
  }
`;

type BellButtonProps = Omit<ComponentProps<typeof IconButton>, 'label' | 'icon'> & { unread?: number };

function BellButton({ unread = 0, ...props }: BellButtonProps) {
  const { t } = useLingui();
  const label =
    unread > 0 ? t`Notifications, ${plural(unread, { one: '# unread', other: '# unread' })}` : t`Notifications`;

  return (
    <CountBadge count={unread}>
      <IconButton label={label} icon={<Bell aria-hidden />} tooltip={false} {...props} />
    </CountBadge>
  );
}

function useRefreshedNotifications() {
  const environment = useRelayEnvironment();
  const refresh = useCallback(
    () => fetchQuery<notificationBellQuery>(environment, notificationsQuery, {}).subscribe({ error: () => undefined }),
    [environment],
  );

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        refresh();
      }
    };
    const timer = window.setInterval(refreshWhenVisible, notificationRefreshInterval);
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [refresh]);

  const { myNotifications } = useLazyLoadQuery<notificationBellQuery>(
    notificationsQuery,
    {},
    { fetchPolicy: 'store-and-network' },
  );

  return { notifications: myNotifications, refresh };
}

function LoadedBell() {
  const { t } = useLingui();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const { formatInstant } = useDateFormat();
  const textOf = useNotificationText();
  const { notifications, refresh } = useRefreshedNotifications();
  const { execute, isProcessing } = useMarkNotificationsReadMutation();
  const [isOpen, setIsOpen] = useState(false);
  const unread = notifications.filter((notification) => !notification.isRead).length;

  const markRead = (ids: string[] | null) => {
    execute({ input: { ids } }).catch(showError);
  };

  const open = (notification: (typeof notifications)[number]) => {
    if (!notification.isRead) {
      markRead([notification.id]);
    }
    setIsOpen(false);
    void navigate(campaignSessionsPath(notification.campaign.campaignId, notification.session.sessionId));
  };

  return (
    <Popover
      open={isOpen}
      onOpenChange={(next) => {
        setIsOpen(next);
        if (next) {
          refresh();
        }
      }}
    >
      <PopoverTrigger asChild>
        <BellButton unread={unread} />
      </PopoverTrigger>
      <PopoverContent align="end" aria-labelledby="notifications-heading">
        <NotificationPanel>
          <NotificationHeader>
            <Heading level={2} size={HeadingSize.Small} id="notifications-heading">
              {t`Notifications`}
            </Heading>
            {unread > 0 && (
              <Button
                variant={ButtonVariant.Ghost}
                size={ControlSize.Small}
                disabled={isProcessing}
                onClick={() => markRead(null)}
              >
                {t`Mark all as read`}
              </Button>
            )}
          </NotificationHeader>
          {notifications.length === 0 ? (
            <NotificationHint>{t`Date polls and fixed dates show up here.`}</NotificationHint>
          ) : (
            <NotificationItems>
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <NotificationButton type="button" onClick={() => open(notification)}>
                    <StatusDot tone={notification.isRead ? Tone.Neutral : Tone.Accent} />
                    <NotificationText $isRead={notification.isRead}>
                      {textOf(notification)}
                      {!notification.isRead && <VisuallyHidden> ({t`unread`})</VisuallyHidden>}
                      <NotificationMeta>
                        {notification.campaign.name} · {formatInstant(parseInstant(notification.createdAt))}
                      </NotificationMeta>
                    </NotificationText>
                  </NotificationButton>
                </li>
              ))}
            </NotificationItems>
          )}
        </NotificationPanel>
      </PopoverContent>
    </Popover>
  );
}

export function NotificationBell() {
  return (
    <QueryBoundary fallback={<BellButton disabled />} errorFallback={<BellButton disabled />}>
      <LoadedBell />
    </QueryBoundary>
  );
}
