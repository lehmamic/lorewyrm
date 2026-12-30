import { useLingui } from '@lingui/react/macro';
import { BookLock, Library, ListTree } from 'lucide-react';
import { useCallback, useDeferredValue, useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link } from 'react-router';

import { Button, ButtonVariant, ControlSize, EmptyState, SearchInput, ToolPanelBody } from '@lorewyrm/design-system';

import { BookAttribution } from '../../books/book-attribution';
import { BookOpenerContext, type OpenBook } from '../../books/book-opener-context';
import { BookOutline } from '../../books/book-outline';
import { BookSearchResults, minimumBookSearchLength } from '../../books/book-search-results';
import { BookSectionView } from '../../books/book-section-view';
import { systemIdOf } from '../../compendium/use-selected-system';
import { useLocale } from '../../i18n/locale-provider';
import { bookSectionPath } from '../../routing/app-path';
import { isPlainClick } from '../../routing/is-plain-click';
import { useSearchField } from '../../routing/url-state';
import { useSideToolFrame } from '../side-tool-frame';
import { SideToolHeader } from '../side-tool-header';
import { ToolQueryBoundary } from '../tool-query-boundary';
import type { booksToolReaderQuery } from './__generated__/booksToolReaderQuery.graphql';
import { type BookPlace, bookPlaceKey } from './book-place';
import { BooksToolContent, ReaderBar } from './books-tool.styled';
import { useLocalSearch } from './use-local-search';

export type BooksToolReaderProps = {
  campaignId: string | null;
  place: BookPlace;
  onOpen: (place: BookPlace) => void;
  onShowShelf: () => void;
};

export function BooksToolReader({ campaignId, place, onOpen, onShowShelf }: BooksToolReaderProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { onLeave } = useSideToolFrame();
  const { bookId, position } = place;
  const placeKey = bookPlaceKey(place);
  const systemId = campaignId ? null : systemIdOf(bookId);
  const [shownKey, setShownKey] = useState(placeKey);
  const [showsContents, setShowsContents] = useState(false);
  const [state, change] = useLocalSearch();
  const [draft, setDraft] = useSearchField(state.search, change);
  const { search, page } = useDeferredValue(state);
  const { readableBooks } = useLazyLoadQuery<booksToolReaderQuery>(
    graphql`
      query booksToolReaderQuery($campaignId: ID, $systemId: String, $locale: String!) {
        readableBooks(campaignId: $campaignId, systemId: $systemId, locale: $locale) {
          bookId
          name
          ...bookOutline_book
          ...bookAttribution_book
        }
      }
    `,
    { campaignId, systemId, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const book = readableBooks.find((candidate) => candidate.bookId === bookId);
  const openBook = useCallback<OpenBook>(
    (nextBookId, nextPosition) => {
      setShowsContents(false);
      if (nextPosition) {
        onOpen({ bookId: nextBookId, position: nextPosition });
      }
    },
    [onOpen],
  );

  if (shownKey !== placeKey) {
    setShownKey(placeKey);
    setShowsContents(false);
  }

  if (!book) {
    return (
      <>
        <SideToolHeader title={t`Books`} />
        <ToolPanelBody>
          <EmptyState
            icon={<BookLock />}
            title={t`This book is not available`}
            description={t`It does not exist, or you cannot read it here.`}
            action={<Button onClick={onShowShelf}>{t`All books`}</Button>}
          />
        </ToolPanelBody>
      </>
    );
  }

  return (
    <BookOpenerContext value={openBook}>
      <SideToolHeader
        title={book.name}
        actions={
          <Button asChild size={ControlSize.Small}>
            <Link
              to={bookSectionPath(campaignId, bookId, position)}
              aria-label={t`Open in the large reader`}
              onClick={(event) => isPlainClick(event) && onLeave?.()}
            >
              {t`Open`}
            </Link>
          </Button>
        }
      />
      <ReaderBar>
        <Button
          variant={ButtonVariant.Ghost}
          size={ControlSize.Small}
          iconStart={<Library aria-hidden />}
          onClick={onShowShelf}
        >
          {t`All books`}
        </Button>
        <Button
          variant={ButtonVariant.Ghost}
          size={ControlSize.Small}
          iconStart={<ListTree aria-hidden />}
          aria-expanded={showsContents}
          onClick={() => setShowsContents(!showsContents)}
        >
          {t`Contents`}
        </Button>
      </ReaderBar>
      {showsContents && (
        <ToolPanelBody>
          <BooksToolContent>
            <SearchInput
              value={draft}
              onValueChange={setDraft}
              placeholder={t`Search in this book`}
              aria-label={t`Search in this book`}
              clearLabel={t`Clear the search`}
            />
            {search.length >= minimumBookSearchLength ? (
              <ToolQueryBoundary>
                <BookSearchResults
                  campaignId={campaignId}
                  systemId={systemId}
                  bookId={bookId}
                  search={search}
                  page={page}
                  onPageChange={(next) => change({ page: next })}
                />
              </ToolQueryBoundary>
            ) : (
              <BookOutline book={book} campaignId={campaignId} position={position} />
            )}
          </BooksToolContent>
        </ToolPanelBody>
      )}
      <ToolPanelBody key={`${bookId}/${position.chapterId}/${position.sectionId}`} hidden={showsContents}>
        <ToolQueryBoundary>
          <BooksToolContent>
            <BookSectionView
              campaignId={campaignId}
              bookId={bookId}
              {...position}
              back={<Button onClick={onShowShelf}>{t`All books`}</Button>}
              isInPanel
            />
            <BookAttribution book={book} />
          </BooksToolContent>
        </ToolQueryBoundary>
      </ToolPanelBody>
    </BookOpenerContext>
  );
}
