export const NotificationKind = {
  SessionCreated: 'SESSION_CREATED' as NotificationKind,
  PollOpened: 'POLL_OPENED' as NotificationKind,
  DateProposed: 'DATE_PROPOSED' as NotificationKind,
  DateFixed: 'DATE_FIXED' as NotificationKind,
  SessionMoved: 'SESSION_MOVED' as NotificationKind,
  SessionCancelled: 'SESSION_CANCELLED' as NotificationKind,
  SecretReleased: 'SECRET_RELEASED' as NotificationKind,
};
export type NotificationKind =
  | 'SESSION_CREATED'
  | 'POLL_OPENED'
  | 'DATE_PROPOSED'
  | 'DATE_FIXED'
  | 'SESSION_MOVED'
  | 'SESSION_CANCELLED'
  | 'SECRET_RELEASED';
