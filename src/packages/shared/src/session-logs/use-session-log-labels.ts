import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';

import { SessionLogKind } from './session-log-kind';
import { SessionLogVisibility } from './session-log-visibility';

export function useSessionLogLabels() {
  const { t } = useLingui();

  return useMemo(() => {
    const kindLabel = (kind: string) => {
      switch (kind) {
        case SessionLogKind.GameMaster:
          return t`Game master log`;
        case SessionLogKind.Diary:
          return t`Diary`;
        case SessionLogKind.Summary:
          return t`Summary`;
        default:
          return t`Notes`;
      }
    };
    const logTitle = (kind: string, characterName: string | null | undefined) => {
      const label = kindLabel(kind);

      return characterName ? t`${label} of ${characterName}` : label;
    };
    const visibilityLabel = (visibility: SessionLogVisibility) => {
      switch (visibility) {
        case SessionLogVisibility.OnlyAuthor:
          return t`Only you`;
        case SessionLogVisibility.OnlyGameMasters:
          return t`Only game masters`;
        case SessionLogVisibility.AfterSession:
          return t`Visible after the session`;
        default:
          return t`Visible to the group`;
      }
    };

    return { kindLabel, logTitle, visibilityLabel };
  }, [t]);
}
