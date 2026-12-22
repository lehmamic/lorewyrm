import { useMemo } from 'react';

import { defaultMarkdownUrlTransform, MarkdownView, type MarkdownViewProps } from '@lorewyrm/design-system';

import { entryIdOfHref } from '../compendium/entry-link';
import { LinkScopeKind } from '../links/can-link';
import { isEntryRefHref } from '../links/entry-ref';
import { useLinkIndex } from '../links/link-index-context';
import { useLinkRules } from '../links/link-scope';
import { type AutoLinkOptions, remarkAutoLink } from '../links/remark-auto-link';
import { MarkdownRouterLink } from './markdown-router-link';

export type MarkdownTextProps = MarkdownViewProps;

function transformEntryUrl(url: string): string {
  return entryIdOfHref(url) ? url : defaultMarkdownUrlTransform(url);
}

export function MarkdownText({
  components,
  remarkPlugins,
  urlTransform = transformEntryUrl,
  ...props
}: MarkdownTextProps) {
  const index = useLinkIndex();
  const rules = useLinkRules();
  const plugins = useMemo(() => {
    if (!index || rules.scope === LinkScopeKind.None) {
      return remarkPlugins;
    }
    const options: AutoLinkOptions = { match: index.matcherFor(rules.scope), rules };
    return [...(remarkPlugins ?? []), [remarkAutoLink, options] as [typeof remarkAutoLink, AutoLinkOptions]];
  }, [index, remarkPlugins, rules]);

  return (
    <MarkdownView
      components={{ a: MarkdownRouterLink, ...components }}
      remarkPlugins={plugins}
      urlTransform={(url) => (isEntryRefHref(url) ? url : urlTransform(url))}
      {...props}
    />
  );
}
