import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { useDateFormat } from '../i18n/format-date';
import { parseLocalDateTime } from '../relay/scalars';
import { NotificationKind } from './notification-kind';

type NotificationData = {
  readonly kind: string;
  readonly actorName?: string | null;
  readonly date?: string | null;
  readonly session: { readonly title: string };
};

export function useNotificationText() {
  const { t } = useLingui();
  const { formatDateTime } = useDateFormat();

  return useCallback(
    ({ kind, actorName, date: wireDate, session: { title } }: NotificationData) => {
      const actor = actorName ?? t`Somebody`;
      const date = wireDate ? formatDateTime(parseLocalDateTime(wireDate)) : '';

      switch (kind) {
        case NotificationKind.PollOpened:
          return t`${actor} started a date poll for ${title}`;
        case NotificationKind.DateProposed:
          return t`${actor} proposed ${date} for ${title}`;
        case NotificationKind.DateFixed:
          return t`${title} takes place on ${date}`;
        case NotificationKind.SessionCreated:
          return t`New session: ${title} on ${date}`;
        case NotificationKind.SessionMoved:
          return t`${title} has moved to ${date}`;
        case NotificationKind.SessionCancelled:
          return date ? t`${title} on ${date} is cancelled` : t`${title} is cancelled`;
        default:
          return title;
      }
    },
    [formatDateTime, t],
  );
}
