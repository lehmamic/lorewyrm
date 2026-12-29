import { useLingui } from '@lingui/react/macro';

type MigrationCounts = {
  readonly migrated: number;
  readonly failed: number;
  readonly waiting: number;
  readonly reverted: number;
  readonly changedSince: number;
};

export function useMigrationLabels() {
  const { t } = useLingui();

  const triggers: Record<string, string> = {
    INSTALL: t`New version installed`,
    CAMPAIGN_UPGRADE: t`Confirmed in a campaign`,
    CHARACTER_UPGRADE: t`Confirmed for a character`,
    OPENED: t`Character or stat block opened`,
    REPLACED_ENTRIES: t`Entry ids replaced`,
    CHOSEN_REPLACEMENT: t`Replacement chosen in the clean up`,
  };
  const statuses: Record<string, string> = {
    PENDING: t`Queued`,
    RUNNING: t`Running`,
    COMPLETED: t`Finished`,
    REVERTING: t`Being taken back`,
    REVERTED: t`Taken back`,
  };
  const outcomes: Record<string, string> = {
    MIGRATED: t`Converted`,
    FAILED: t`Failed`,
    WAITING: t`Waiting for a locked book`,
    REVERTED: t`Taken back`,
    CHANGED_SINCE: t`Changed since, left as it is`,
  };
  const kinds: Record<string, string> = {
    CHARACTER: t`Character`,
    STATBLOCK: t`Stat block`,
    ARTICLE: t`Article`,
    ENCOUNTER: t`Encounter`,
    SESSION: t`Session`,
    SESSION_LOG: t`Session log`,
    WORLD: t`World`,
    CAMPAIGN: t`Campaign`,
  };

  const resultLabel = ({ migrated, failed, waiting, reverted, changedSince }: MigrationCounts) =>
    [
      migrated > 0 && t`${migrated} converted`,
      failed > 0 && t`${failed} failed`,
      waiting > 0 && t`${waiting} waiting`,
      reverted > 0 && t`${reverted} taken back`,
      changedSince > 0 && t`${changedSince} changed since`,
    ]
      .filter(Boolean)
      .join(' · ') || t`Nothing to convert`;

  return {
    triggerLabel: (trigger: string) => triggers[trigger] ?? trigger,
    statusLabel: (status: string) => statuses[status] ?? status,
    outcomeLabel: (outcome: string) => outcomes[outcome] ?? outcome,
    kindLabel: (kind: string) => kinds[kind] ?? kind,
    resultLabel,
  };
}
