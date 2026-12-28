import { useCallback } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { BookOpenerContext, type OpenBook } from '../../books/book-opener-context';
import { startPosition, useBookPositions } from '../../books/book-position';
import { BookShelf } from '../../books/book-shelf';
import { NoBooks } from '../../books/no-books';
import { useLocale } from '../../i18n/locale-provider';
import { SearchedSystem } from '../searched-system';
import type { booksToolShelfQuery } from './__generated__/booksToolShelfQuery.graphql';
import type { BookPlace } from './book-place';
import { BooksToolContent } from './books-tool.styled';
import { useLocalSearch } from './use-local-search';

type ShelfProps = {
  campaignId: string | null;
  systemId: string | null;
  onOpen: (place: BookPlace) => void;
};

function Shelf({ campaignId, systemId, onOpen }: ShelfProps) {
  const { locale } = useLocale();
  const { readPosition } = useBookPositions(campaignId);
  const [state, change] = useLocalSearch();
  const { readableBooks } = useLazyLoadQuery<booksToolShelfQuery>(
    graphql`
      query booksToolShelfQuery($campaignId: ID, $systemId: String, $locale: String!) {
        readableBooks(campaignId: $campaignId, systemId: $systemId, locale: $locale) {
          bookId
          chapters {
            chapterId
            sections {
              sectionId
            }
          }
          ...bookShelf_books
        }
      }
    `,
    { campaignId, systemId, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const openBook = useCallback<OpenBook>(
    (bookId, position) => {
      const chapters = readableBooks.find((book) => book.bookId === bookId)?.chapters ?? [];
      const start = position ?? startPosition(chapters, readPosition(bookId));

      if (start) {
        onOpen({ bookId, position: start });
      }
    },
    [onOpen, readPosition, readableBooks],
  );

  if (readableBooks.length === 0) {
    return <NoBooks campaignId={campaignId} />;
  }

  return (
    <BookOpenerContext value={openBook}>
      <BookShelf
        books={readableBooks}
        campaignId={campaignId}
        systemId={systemId}
        state={state}
        change={change}
        headingLevel={3}
      />
    </BookOpenerContext>
  );
}

export function BooksToolShelf({ campaignId, onOpen }: Omit<ShelfProps, 'systemId'>) {
  return (
    <BooksToolContent>
      {campaignId ? (
        <Shelf campaignId={campaignId} systemId={null} onOpen={onOpen} />
      ) : (
        <SearchedSystem empty={<NoBooks campaignId={null} />}>
          {(systemId) => <Shelf campaignId={null} systemId={systemId} onOpen={onOpen} />}
        </SearchedSystem>
      )}
    </BooksToolContent>
  );
}
