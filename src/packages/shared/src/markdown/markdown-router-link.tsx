import type { MouseEvent } from 'react';
import { Link } from 'react-router';

import { isExternalHref, MarkdownLink, type MarkdownLinkProps } from '@dm-tool/design-system';

import { CompendiumEntryLink } from '../compendium/compendium-entry-link';
import { entryIdOfHref } from '../compendium/entry-link';

function scrollToAnchor(event: MouseEvent<HTMLAnchorElement>, href: string) {
  event.preventDefault();
  document.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView();
}

export function MarkdownRouterLink(props: MarkdownLinkProps) {
  const { node: _node, href, children, ...rest } = props;

  const entryId = entryIdOfHref(href);

  if (entryId) {
    return <CompendiumEntryLink entryId={entryId}>{children}</CompendiumEntryLink>;
  }

  if (!href || isExternalHref(href)) {
    return <MarkdownLink {...props} />;
  }

  if (href.startsWith('#')) {
    return (
      <a href={href} {...rest} onClick={(event) => scrollToAnchor(event, href)}>
        {children}
      </a>
    );
  }

  return (
    <Link to={href} {...rest}>
      {children}
    </Link>
  );
}
