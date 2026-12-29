import { useLingui } from '@lingui/react/macro';
import { CloudOff } from 'lucide-react';
import type { ReactNode } from 'react';

import { EmptyState, Spinner } from '@lorewyrm/design-system';

import { QueryBoundary } from '../relay/query-boundary';

export function ToolQueryBoundary({ children }: { children: ReactNode }) {
  const { t } = useLingui();

  return (
    <QueryBoundary
      fallback={<Spinner label={t`Loading`} />}
      errorFallback={
        <EmptyState
          icon={<CloudOff />}
          title={t`This could not be loaded`}
          description={t`Check your connection and reload the page.`}
        />
      }
    >
      {children}
    </QueryBoundary>
  );
}
