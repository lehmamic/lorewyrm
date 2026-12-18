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
        default:
          return t`${title} takes place on ${date}`;
      }
    },
    [formatDateTime, t],
  );
}
