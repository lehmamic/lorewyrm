import { MarkdownView, type MarkdownViewProps } from '@dm-tool/design-system';

import { MarkdownRouterLink } from './markdown-router-link';

export type MarkdownTextProps = MarkdownViewProps;

export function MarkdownText({ components, ...props }: MarkdownTextProps) {
  return <MarkdownView components={{ a: MarkdownRouterLink, ...components }} {...props} />;
}
