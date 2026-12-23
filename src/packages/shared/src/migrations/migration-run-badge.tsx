import { CircleCheck, Clock, LoaderCircle, TriangleAlert, Undo2 } from 'lucide-react';

import { Badge, Tone } from '@lorewyrm/design-system';

import { MigrationRunStatus } from './migration-run-status';
import { useMigrationLabels } from './use-migration-labels';

const looks = {
  PENDING: { tone: Tone.Neutral, Icon: Clock },
  RUNNING: { tone: Tone.Info, Icon: LoaderCircle },
  COMPLETED: { tone: Tone.Success, Icon: CircleCheck },
  REVERTING: { tone: Tone.Info, Icon: LoaderCircle },
  REVERTED: { tone: Tone.Neutral, Icon: Undo2 },
};

const finishedWithFailures = { tone: Tone.Warning, Icon: TriangleAlert };

type MigrationRunBadgeProps = { status: string; failed: number };

export function MigrationRunBadge({ status, failed }: MigrationRunBadgeProps) {
  const { statusLabel } = useMigrationLabels();
  const { tone, Icon } =
    status === MigrationRunStatus.Completed && failed > 0
      ? finishedWithFailures
      : (looks[status as MigrationRunStatus] ?? looks[MigrationRunStatus.Pending]);

  return (
    <Badge tone={tone} icon={<Icon aria-hidden />}>
      {statusLabel(status)}
    </Badge>
  );
}
