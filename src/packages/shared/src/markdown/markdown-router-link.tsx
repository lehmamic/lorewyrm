import type { MouseEvent } from 'react';
import { Link } from 'react-router';

import { isExternalHref, MarkdownLink, type MarkdownLinkProps } from '@lorewyrm/design-system';

import { entryIdOfHref } from '../compendium/entry-link';
import { isEntryRefHref, parseEntryRef } from '../links/entry-ref';
import { CompendiumTextLink, EntryRefLink } from '../links/entry-ref-link';
import { LinkKind } from '../links/link-kind';
import { useReportLinkedEntry } from '../links/linked-entries';

function scrollToAnchor(event: MouseEvent<HTMLAnchorElement>, href: string) {
  event.preventDefault();
  document.getElementById(decodeURIComponent(href.slice(1)))?.scrollIntoView();
}

export function MarkdownRouterLink(props: MarkdownLinkProps) {
  const { node: _node, href, children, ...rest } = props;

  const entryId = entryIdOfHref(href);
  const reference = parseEntryRef(href);
  useReportLinkedEntry(reference?.kind === LinkKind.Compendium ? reference.id : null);

  if (entryId) {
    return <CompendiumTextLink entryId={entryId}>{children}</CompendiumTextLink>;
  }

  if (isEntryRefHref(href)) {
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
