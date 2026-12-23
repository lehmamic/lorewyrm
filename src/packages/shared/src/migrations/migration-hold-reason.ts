export const MigrationHoldReason = {
  Failed: 'FAILED' as MigrationHoldReason,
  TakenBack: 'TAKEN_BACK' as MigrationHoldReason,
  WaitingForBook: 'WAITING_FOR_BOOK' as MigrationHoldReason,
};
export type MigrationHoldReason = 'FAILED' | 'TAKEN_BACK' | 'WAITING_FOR_BOOK';
