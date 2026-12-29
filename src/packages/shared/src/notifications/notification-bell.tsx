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
  AppCommandSection,
  noParameters,
  useRegisterAppCommands,
} from '../app-commands';
import { useRefreshCharacterSecrets } from '../character-secrets/use-refresh-character-secrets';
import { SettingsSectionId } from '../pages/settings/settings-section-id';
import { QueryBoundary } from '../relay/query-boundary';
import {
  campaignSessionsPath,
  characterSecretsPath,
  charactersPath,
  sessionPattern,
  settingsPath,
} from '../routing/app-path';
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
  const refreshSecrets = useRefreshCharacterSecrets();
  const content = useRef<HTMLDivElement>(null);
  const settingsLabel = t`Notification settings`;

  const commands = useMemo(
    (): AppCommand[] => [
      {
        id: 'notifications.show',
        title: t`Show notifications`,
        section: AppCommandSection.App,
        effect: AppCommandEffect.Change,
        icon: <Bell aria-hidden />,
        parameters: noParameters,
        isAvailable: true,
        run: () => setOpen(true),
      },
    ],
    [setOpen, t],
  );
  useRegisterAppCommands(commands);

  const focusContent = () => content.current?.focus();

  const open = ({ campaign, session, character }: CenterNotification) => {
    setOpen(false);
    if (character) {
      // The page of the character can be open already, loaded before the secret was shared
      refreshSecrets(character.characterId);
      void navigate(
        character.isDeleted
          ? charactersPath(campaign.campaignId)
          : characterSecretsPath(campaign.campaignId, character.characterId),
      );
      return;
    }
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
          focusContent();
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
