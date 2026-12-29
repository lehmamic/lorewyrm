import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

import { useCharacterLabels } from '../characters/use-character-labels';
import { useDateFormat } from '../i18n/format-date';
import { parseLocalDateTime } from '../relay/scalars';
import { NotificationKind } from './notification-kind';

type NotificationData = {
  readonly kind: string;
  readonly actorName?: string | null;
  readonly date?: string | null;
  readonly session: { readonly title: string };
  readonly character?: { readonly name?: string | null } | null;
};

export function useNotificationText() {
  const { t } = useLingui();
  const { formatDateTime } = useDateFormat();
  const { characterName } = useCharacterLabels();

  return useCallback(
    ({ kind, actorName, date: wireDate, session: { title }, character }: NotificationData) => {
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
        case NotificationKind.SecretReleased: {
          const name = characterName(character?.name);
          return t`${actor} shared a secret of ${name} with you`;
        }
        default:
          return title;
      }
    },
    [characterName, formatDateTime, t],
  );
}
