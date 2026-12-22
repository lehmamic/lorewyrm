import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Spinner, Text, TextColor } from '@lorewyrm/design-system';

import { QueryBoundary } from '../relay/query-boundary';

export function NpcBoundary({ errorFallback, children }: { errorFallback?: ReactNode; children: ReactNode }) {
  const { t } = useLingui();

  return (
    <QueryBoundary
      fallback={<Spinner label={t`Loading`} />}
      errorFallback={errorFallback ?? <Text color={TextColor.Muted}>{t`This could not be loaded`}</Text>}
    >
      {children}
    </QueryBoundary>
  );
}
