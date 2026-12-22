import type { MouseEvent } from 'react';
import { Link } from 'react-router';

import { isExternalHref, MarkdownLink, type MarkdownLinkProps } from '@lorewyrm/design-system';

import { entryIdOfHref } from '../compendium/entry-link';
import { isEntryRefHref, parseEntryRef } from '../links/entry-ref';
import { CompendiumTextLink, EntryRefLink } from '../links/entry-ref-link';

function scrollToAnchor(event: MouseEvent<HTMLAnchorElement>, href: string) {
  event.preventDefault();
  document.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView();
}

export function MarkdownRouterLink(props: MarkdownLinkProps) {
  const { node: _node, href, children, ...rest } = props;

  const entryId = entryIdOfHref(href);

  if (entryId) {
    return <CompendiumTextLink entryId={entryId}>{children}</CompendiumTextLink>;
  }

  if (isEntryRefHref(href)) {
    const reference = parseEntryRef(href);

    return reference ? (
      <EntryRefLink reference={reference} isQuiet={'data-quiet' in props}>
        {children}
      </EntryRefLink>
    ) : (
      <>{children}</>
    );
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
