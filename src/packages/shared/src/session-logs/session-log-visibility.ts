import { SessionStatus } from '../sessions/session-status';
import { SessionLogKind } from './session-log-kind';

export const SessionLogVisibility = {
  OnlyAuthor: 'onlyAuthor' as SessionLogVisibility,
  OnlyGameMasters: 'onlyGameMasters' as SessionLogVisibility,
  AfterSession: 'afterSession' as SessionLogVisibility,
  Group: 'group' as SessionLogVisibility,
};
export type SessionLogVisibility = 'onlyAuthor' | 'onlyGameMasters' | 'afterSession' | 'group';

type VisibleLog = {
  readonly kind: string;
  readonly text: string;
  readonly isReleased: boolean;
  readonly isSecretReleased: boolean | null | undefined;
};

export function visibilityOf(log: VisibleLog, sessionStatus: string): SessionLogVisibility {
  if (log.kind !== SessionLogKind.GameMaster) {
    return log.isReleased ? SessionLogVisibility.Group : SessionLogVisibility.OnlyAuthor;
  }
  if (!log.text && !log.isSecretReleased) {
    return SessionLogVisibility.OnlyGameMasters;
  }
  return sessionStatus === SessionStatus.Played ? SessionLogVisibility.Group : SessionLogVisibility.AfterSession;
}
