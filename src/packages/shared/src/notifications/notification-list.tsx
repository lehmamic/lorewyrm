import { useLingui } from '@lingui/react/macro';
import { Trash2 } from 'lucide-react';
import { useRef } from 'react';

import { ControlSize, IconButton, StatusDot, Tone, VisuallyHidden } from '@lorewyrm/design-system';

import { useDateFormat } from '../i18n/format-date';
import { parseInstant } from '../relay/scalars';
import {
  NotificationButton,
  NotificationItem,
  NotificationItems,
  NotificationMeta,
  NotificationText,
  NotificationTime,
} from './notification-bell.styled';
import type { CenterNotification } from './use-notification-center';
import { useNotificationText } from './use-notification-text';

type NotificationListProps = {
  notifications: readonly CenterNotification[];
  isNew: (notification: CenterNotification) => boolean;
  onOpen: (notification: CenterNotification) => void;
  onRemove: (id: string) => void;
  onEmptied: () => void;
};

export function NotificationList({ notifications, isNew, onOpen, onRemove, onEmptied }: NotificationListProps) {
  const { t } = useLingui();
  const { formatInstant } = useDateFormat();
  const textOf = useNotificationText();
  const deleteButtons = useRef(new Map<string, HTMLButtonElement>());

  const removeAt = (index: number) => {
    const neighbor = notifications[index + 1] ?? notifications[index - 1];
    if (neighbor) {
      deleteButtons.current.get(neighbor.id)?.focus();
    } else {
      onEmptied();
    }
    onRemove(notifications[index].id);
  };

  return (
    <NotificationItems>
      {notifications.map((notification, index) => {
        const { id, campaign, createdAt } = notification;
        const text = textOf(notification);
        const isUnseen = isNew(notification);

        return (
          <NotificationItem key={id}>
            <NotificationButton type="button" onClick={() => onOpen(notification)}>
              <StatusDot tone={isUnseen ? Tone.Accent : Tone.Neutral} />
              <NotificationText $isNew={isUnseen}>
                {text}
                {isUnseen && <VisuallyHidden> ({t`new`})</VisuallyHidden>}
                <NotificationMeta>
                  {campaign.name} ·{' '}
                  <NotificationTime dateTime={createdAt}>{formatInstant(parseInstant(createdAt))}</NotificationTime>
                </NotificationMeta>
              </NotificationText>
            </NotificationButton>
            <IconButton
              ref={(button) => {
                if (button) {
                  deleteButtons.current.set(id, button);
                } else {
                  deleteButtons.current.delete(id);
                }
              }}
              label={t`Delete notification: ${text}`}
              icon={<Trash2 aria-hidden />}
              size={ControlSize.Small}
              tooltip={false}
              onClick={() => removeAt(index)}
            />
          </NotificationItem>
        );
      })}
    </NotificationItems>
  );
}
