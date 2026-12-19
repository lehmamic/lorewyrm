import type { ReactNode } from 'react';

import { EmptyState } from '@dm-tool/design-system';

import { PageRoot } from '../pages/page.styled';

type PrintMessageProps = { icon: ReactNode; title: string; description?: string };

export function PrintMessage(props: PrintMessageProps) {
  return (
    <PageRoot>
      <EmptyState {...props} />
    </PageRoot>
  );
}
