import { Link, type LinkProps } from 'react-router';

import { bookPath, bookSectionPath } from '../routing/app-path';
import { isPlainClick } from '../routing/is-plain-click';
import { useBookOpener } from './book-opener-context';
import type { BookPosition } from './book-position';

export type BookLinkProps = Omit<LinkProps, 'to'> & {
  campaignId: string | null;
  bookId: string;
  position: BookPosition | null;
  linkSearch?: string;
};

export function BookLink({ campaignId, bookId, position, linkSearch, onClick, ...props }: BookLinkProps) {
  const openBook = useBookOpener();
  const path = position
    ? bookSectionPath(campaignId, bookId, position.chapterId, position.sectionId, linkSearch)
    : bookPath(campaignId, bookId, linkSearch);

  return (
    <Link
      {...props}
      to={path}
      onClick={(event) => {
        onClick?.(event);
        if (openBook && !event.defaultPrevented && isPlainClick(event)) {
          event.preventDefault();
          openBook(bookId, position);
        }
      }}
    />
  );
}
