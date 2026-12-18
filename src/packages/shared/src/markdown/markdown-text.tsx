import { defaultMarkdownUrlTransform, MarkdownView, type MarkdownViewProps } from '@dm-tool/design-system';

import { entryIdOfHref } from '../compendium/entry-link';
import { MarkdownRouterLink } from './markdown-router-link';

export type MarkdownTextProps = MarkdownViewProps;

function transformUrl(url: string): string {
  return entryIdOfHref(url) ? url : defaultMarkdownUrlTransform(url);
}

export function MarkdownText({ components, ...props }: MarkdownTextProps) {
  return <MarkdownView components={{ a: MarkdownRouterLink, ...components }} urlTransform={transformUrl} {...props} />;
}
