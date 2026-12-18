import { useLingui } from '@lingui/react/macro';
import { useMemo } from 'react';

import { DateVote } from './date-vote';
import { SessionStatus } from './session-status';

export function useSessionLabels() {
  const { t } = useLingui();

  return useMemo(() => {
    const statusLabel = (status: string) => {
      switch (status) {
        case SessionStatus.DatePoll:
          return t`Date poll`;
        case SessionStatus.Scheduled:
          return t`Scheduled`;
        case SessionStatus.Played:
          return t`Played`;
        default:
          return t`Draft`;
      }
    };
    const statusDescription = (status: string) => {
      switch (status) {
        case SessionStatus.DatePoll:
          return t`The players are voting on the date.`;
        case SessionStatus.Scheduled:
          return t`The date is fixed.`;
        case SessionStatus.Played:
          return t`The session is over.`;
        default:
          return t`The session has no date yet.`;
      }
    };
    const voteLabel = (vote: string) => {
      switch (vote) {
        case DateVote.Yes:
          return t`Yes`;
        case DateVote.Maybe:
          return t`Maybe`;
        default:
          return t`No`;
      }
    };
    const personName = (name: string | null | undefined) => name ?? t`Unknown player`;

    return { statusLabel, statusDescription, voteLabel, personName };
  }, [t]);
}
