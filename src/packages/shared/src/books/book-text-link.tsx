import { createContext, useContext } from 'react';

import type { MarkdownLinkProps } from '@lorewyrm/design-system';

import { MarkdownRouterLink } from '../markdown/markdown-router-link';
import { isPlainClick } from '../routing/is-plain-click';
import { BookLink, type BookLinkProps } from './book-link';
import type { BookPosition } from './book-position';
import { positionOfHref } from './book-url';

export type BookOfText = Pick<BookLinkProps, 'campaignId' | 'bookId' | 'linkSearch'> & {
  onFollow: (position: BookPosition) => void;
};

export const BookOfTextContext = createContext<BookOfText | null>(null);

export function BookTextLink(props: MarkdownLinkProps) {
  const book = useContext(BookOfTextContext);
  const { node: _node, href, ...rest } = props;
  const position = positionOfHref(href);

  if (!book || !position) {
    return <MarkdownRouterLink {...props} />;
  }

  const { onFollow, ...link } = book;

  return (
    <BookLink {...rest} {...link} position={position} onClick={(event) => isPlainClick(event) && onFollow(position)} />
  );
}
