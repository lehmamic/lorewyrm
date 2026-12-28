import { createContext, useContext } from 'react';

import type { MarkdownLinkProps } from '@lorewyrm/design-system';

import { MarkdownRouterLink } from '../markdown/markdown-router-link';
import { BookLink, type BookLinkProps } from './book-link';
import { positionOfHref } from './book-url';

export type BookOfText = Pick<BookLinkProps, 'campaignId' | 'bookId' | 'linkSearch'>;

export const BookOfTextContext = createContext<BookOfText | null>(null);

export function BookTextLink(props: MarkdownLinkProps) {
  const book = useContext(BookOfTextContext);
  const { node: _node, href, ...rest } = props;
  const position = positionOfHref(href);

  return book && position ? <BookLink {...rest} {...book} position={position} /> : <MarkdownRouterLink {...props} />;
}
