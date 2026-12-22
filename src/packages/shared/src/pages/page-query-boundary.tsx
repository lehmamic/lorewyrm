import { useLingui } from '@lingui/react/macro';
import { CloudOff } from 'lucide-react';
import type { ReactNode } from 'react';

import { EmptyState, Spinner } from '@lorewyrm/design-system';

import { QueryBoundary } from '../relay/query-boundary';
import { PageLoading } from './page-query-boundary.styled';

export function PageQueryBoundary({ children }: { children: ReactNode }) {
  const { t } = useLingui();

  return (
    <QueryBoundary
      fallback={
        <PageLoading>
          <Spinner label={t`Loading`} />
        </PageLoading>
      }
      errorFallback={
        <PageLoading>
          <EmptyState
            icon={<CloudOff />}
            title={t`This could not be loaded`}
            description={t`Check your connection and reload the page.`}
          />
        </PageLoading>
      }
    >
      {children}
    </QueryBoundary>
  );
}
