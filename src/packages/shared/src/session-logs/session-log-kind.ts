export const SessionLogKind = {
  GameMaster: 'GAME_MASTER' as SessionLogKind,
  Diary: 'DIARY' as SessionLogKind,
  Summary: 'SUMMARY' as SessionLogKind,
  Notes: 'NOTES' as SessionLogKind,
};
export type SessionLogKind = 'GAME_MASTER' | 'DIARY' | 'SUMMARY' | 'NOTES';

export const playerLogKinds: readonly SessionLogKind[] = [
  SessionLogKind.Diary,
  SessionLogKind.Summary,
  SessionLogKind.Notes,
];
