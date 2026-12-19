import { describe, expect, it } from 'vitest';

import { SessionStatus } from '../sessions/session-status';
import { SessionLogKind } from './session-log-kind';
import { SessionLogVisibility, visibilityOf } from './session-log-visibility';

const gameMasterLog = { kind: SessionLogKind.GameMaster, text: 'Open', isReleased: false, isSecretReleased: false };
const diary = { kind: SessionLogKind.Diary, text: 'Dear diary', isReleased: false, isSecretReleased: null };

describe('visibilityOf', () => {
  it('shows a game master log to the group once the session is played', () => {
    expect(visibilityOf(gameMasterLog, SessionStatus.Scheduled)).toBe(SessionLogVisibility.AfterSession);
    expect(visibilityOf(gameMasterLog, SessionStatus.Played)).toBe(SessionLogVisibility.Group);
  });

  it('keeps a log with nothing but a secret part among game masters until its release', () => {
    const secretOnly = { ...gameMasterLog, text: '' };

    expect(visibilityOf(secretOnly, SessionStatus.Played)).toBe(SessionLogVisibility.OnlyGameMasters);
    expect(visibilityOf({ ...secretOnly, isSecretReleased: true }, SessionStatus.Played)).toBe(
      SessionLogVisibility.Group,
    );
  });

  it('follows the release of a player entry in every status', () => {
    expect(visibilityOf(diary, SessionStatus.Played)).toBe(SessionLogVisibility.OnlyAuthor);
    expect(visibilityOf({ ...diary, isReleased: true }, SessionStatus.Draft)).toBe(SessionLogVisibility.Group);
  });
});
