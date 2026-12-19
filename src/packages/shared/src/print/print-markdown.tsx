import type { ComponentProps } from 'react';

import type { MarkdownViewProps } from '@dm-tool/design-system';

export const plainMarkdown: MarkdownViewProps['components'] = {
  a: ({ children }: ComponentProps<'a'>) => <span>{children}</span>,
};
