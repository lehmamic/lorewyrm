import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Text, TextColor, TextSize } from '@lorewyrm/design-system';

export function SummaryText({ children }: { children: ReactNode }) {
  const { t } = useLingui();

  return children ? (
    <Text size={TextSize.Small}>{children}</Text>
  ) : (
    <Text size={TextSize.Small} color={TextColor.Muted}>{t`No short version yet.`}</Text>
  );
}

export function NotAvailable() {
  const { t } = useLingui();

  return <Text size={TextSize.Small} color={TextColor.Muted}>{t`This entry is not available.`}</Text>;
}
