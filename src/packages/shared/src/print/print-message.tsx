import type { ReactNode } from 'react';

import { ContentArea, ContentWidth, EmptyState } from '@dm-tool/design-system';

type PrintMessageProps = { icon: ReactNode; title: string; description?: string };

export function PrintMessage(props: PrintMessageProps) {
  return (
    <ContentArea width={ContentWidth.Form}>
      <EmptyState {...props} />
    </ContentArea>
  );
}
