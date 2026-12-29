import { plural } from '@lingui/core/macro';
import { useLingui } from '@lingui/react/macro';
import { Bell, Settings } from 'lucide-react';
import { type ComponentProps, useMemo, useRef } from 'react';
import { Link, useMatch, useNavigate } from 'react-router';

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
  Tooltip,
} from '@lorewyrm/design-system';

import {
  type AppCommand,
  AppCommandEffect,
  AppCommandOrigin,
  AppCommandSection,
  noParameters,
  useRegisterAppCommands,
} from '../app-commands';
import { SettingsSectionId } from '../pages/settings/settings-section-id';
import { QueryBoundary } from '../relay/query-boundary';
import { campaignSessionsPath, sessionPattern, settingsPath } from '../routing/app-path';
import {
  NotificationActions,
  NotificationHeader,
  NotificationHint,
  NotificationPanel,
} from './notification-bell.styled';
import { NotificationList } from './notification-list';
import { type CenterNotification, useNotificationCenter } from './use-notification-center';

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

function useOpenSessionId(): string | null {
  const sessionId = useMatch(sessionPattern)?.params.sessionId;
  return sessionId && sessionId !== 'new' ? sessionId : null;
}

function LoadedBell() {
  const { t } = useLingui();
  const navigate = useNavigate();
  const { isOpen, setOpen, unreadCount, notifications, hasMore, isNew, isLoadingMore, showMore, remove, removeAll } =
    useNotificationCenter(useOpenSessionId());
  const content = useRef<HTMLDivElement>(null);
  const keepsFocus = useRef(false);
  const settingsLabel = t`Notification settings`;

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'notifications.show',
        title: t`Show notifications`,
        section: AppCommandSection.App,
        effect: AppCommandEffect.Show,
        icon: <Bell aria-hidden />,
        parameters: noParameters,
        isAvailable: true,
        run: (_, origin) => {
          keepsFocus.current = origin === AppCommandOrigin.Agent;
          setOpen(true);
        },
      },
    ],
    [setOpen, t],
  );
  useRegisterAppCommands(commands);

  const focusContent = () => content.current?.focus();

  const open = ({ campaign, session }: CenterNotification) => {
    setOpen(false);
    void navigate(campaignSessionsPath(campaign.campaignId, session.isDeleted ? undefined : session.sessionId));
  };

  return (
    <Popover open={isOpen} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <BellButton unread={unreadCount} />
      </PopoverTrigger>
      <PopoverContent
        ref={content}
        align="end"
        aria-labelledby="notifications-heading"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (!keepsFocus.current) {
            focusContent();
          }
          keepsFocus.current = false;
        }}
      >
        <NotificationPanel>
          <NotificationHeader>
            <Heading level={2} size={HeadingSize.Small} id="notifications-heading">
              {t`Notifications`}
            </Heading>
            <NotificationActions>
              {notifications.length > 0 && (
                <Button
                  variant={ButtonVariant.Ghost}
                  size={ControlSize.Small}
                  onClick={() => {
                    focusContent();
                    removeAll();
                  }}
                >
                  {t`Delete all`}
                </Button>
              )}
              <Tooltip content={settingsLabel}>
                <Button asChild variant={ButtonVariant.Ghost} size={ControlSize.Small}>
                  <Link
                    to={settingsPath(SettingsSectionId.Notifications)}
                    aria-label={settingsLabel}
                    onClick={() => setOpen(false)}
                  >
                    <Settings aria-hidden />
                  </Link>
                </Button>
              </Tooltip>
            </NotificationActions>
          </NotificationHeader>
          {notifications.length === 0 ? (
            <NotificationHint>
              {t`You have no notifications. Date polls and the dates of your sessions show up here.`}
            </NotificationHint>
          ) : (
            <NotificationList
              notifications={notifications}
              isNew={isNew}
              onOpen={open}
              onRemove={remove}
              onEmptied={focusContent}
            />
          )}
          {hasMore && notifications.length > 0 && (
            <Button variant={ButtonVariant.Ghost} size={ControlSize.Small} isLoading={isLoadingMore} onClick={showMore}>
              {t`Show more`}
            </Button>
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
