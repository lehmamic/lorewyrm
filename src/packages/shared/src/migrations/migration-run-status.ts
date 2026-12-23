export const MigrationRunStatus = {
  Pending: 'PENDING' as MigrationRunStatus,
  Running: 'RUNNING' as MigrationRunStatus,
  Completed: 'COMPLETED' as MigrationRunStatus,
  Reverting: 'REVERTING' as MigrationRunStatus,
  Reverted: 'REVERTED' as MigrationRunStatus,
};
export type MigrationRunStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'REVERTING' | 'REVERTED';

const activeStatuses: readonly string[] = [
  MigrationRunStatus.Pending,
  MigrationRunStatus.Running,
  MigrationRunStatus.Reverting,
];

export function isActiveRun({ status }: { readonly status: string }): boolean {
  return activeStatuses.includes(status);
}
