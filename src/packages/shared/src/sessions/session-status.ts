import { Tone } from '@lorewyrm/design-system';

export const SessionStatus = {
  Draft: 'DRAFT' as SessionStatus,
  DatePoll: 'DATE_POLL' as SessionStatus,
  Scheduled: 'SCHEDULED' as SessionStatus,
  Played: 'PLAYED' as SessionStatus,
};
export type SessionStatus = 'DRAFT' | 'DATE_POLL' | 'SCHEDULED' | 'PLAYED';

export function sessionStatusTone(status: string): Tone {
  switch (status) {
    case SessionStatus.DatePoll:
      return Tone.Warning;
    case SessionStatus.Scheduled:
      return Tone.Success;
    case SessionStatus.Played:
      return Tone.Info;
    default:
      return Tone.Neutral;
  }
}
