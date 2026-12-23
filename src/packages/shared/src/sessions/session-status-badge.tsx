import { useLingui } from '@lingui/react/macro';

import { StatusDot, Tooltip } from '@lorewyrm/design-system';

import { sessionStatusTone } from './session-status';
import { StatusButton } from './session-status-badge.styled';
import { useSessionLabels } from './use-session-labels';

export function SessionStatusBadge({ status }: { status: string }) {
  const { t } = useLingui();
  const { statusLabel, statusDescription } = useSessionLabels();
  const label = statusLabel(status);

  return (
    <Tooltip content={statusDescription(status)}>
      <StatusButton type="button" aria-label={t`Status: ${label}`}>
        <StatusDot tone={sessionStatusTone(status)} />
        {label}
      </StatusButton>
    </Tooltip>
  );
}
