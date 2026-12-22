import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { QueryBoundary } from '../relay/query-boundary';
import { PeekMessage } from './peek-frame';

export function PeekBoundary({ children }: { children: ReactNode }) {
  const { t } = useLingui();

  return (
    <QueryBoundary
      fallback={<PeekMessage title={t`Loading`} />}
      errorFallback={
        <PeekMessage title={t`This could not be loaded`} description={t`Check your connection and reload the page.`} />
      }
    >
      {children}
    </QueryBoundary>
  );
}
