import { Plural, useLingui } from '@lingui/react/macro';
import { Suspense, useDeferredValue } from 'react';
import { graphql, useFragment } from 'react-relay';

import {
  Badge,
  BookCoverSize,
  CardDescription,
  CardVariant,
  Heading,
  HeadingSize,
  SearchInput,
  Spinner,
} from '@lorewyrm/design-system';

import { type ChangeUrlState, type PagedSearch, UrlHistory, useSearchField } from '../routing/url-state';
import type { bookShelf_books$key } from './__generated__/bookShelf_books.graphql';
import { BookAttribution } from './book-attribution';
import { BookCoverPicture } from './book-cover-picture';
import { BookLink } from './book-link';
import { BookSearchResults, minimumBookSearchLength } from './book-search-results';
import { ShelfCard, ShelfGrid } from './book-shelf.styled';

export type BookShelfProps = {
  books: bookShelf_books$key;
  campaignId: string | null;
  systemId: string | null;
  state: PagedSearch;
  change: ChangeUrlState<PagedSearch>;
  headingLevel?: 2 | 3;
};

export function BookShelf({ books: booksKey, campaignId, systemId, state, change, headingLevel = 2 }: BookShelfProps) {
  const { t } = useLingui();
  const [draft, setDraft] = useSearchField(state.search, change);
  const { search, page } = useDeferredValue(state);
  const books = useFragment(
    graphql`
      fragment bookShelf_books on ReadableBook @relay(plural: true) {
        bookId
        name
        isLicensed
        coverImageId
        coverCampaignId
        chapters {
          chapterId
        }
        ...bookAttribution_book
      }
    `,
    booksKey,
  );

  return (
    <>
      <SearchInput
        value={draft}
        onValueChange={setDraft}
        placeholder={t`Search in all books`}
        aria-label={t`Search in all books`}
        clearLabel={t`Clear the search`}
      />
      {search.length >= minimumBookSearchLength ? (
        <Suspense fallback={<Spinner label={t`Searching`} />}>
          <BookSearchResults
            campaignId={campaignId}
            systemId={systemId}
            bookId={null}
            search={search}
            page={page}
            onPageChange={(next) => change({ page: next }, { history: UrlHistory.Replace })}
          />
        </Suspense>
      ) : (
        <ShelfGrid>
          {books.map((book) => (
            <ShelfCard key={book.bookId} asChild variant={CardVariant.Interactive}>
              <BookLink campaignId={campaignId} bookId={book.bookId} position={null}>
                <BookCoverPicture
                  bookId={book.bookId}
                  name={book.name}
                  coverImageId={book.coverImageId}
                  coverCampaignId={book.coverCampaignId}
                  size={BookCoverSize.Shelf}
                />
                <Heading level={headingLevel} size={HeadingSize.Medium}>
                  {book.name}
                </Heading>
                <CardDescription>
                  <Plural value={book.chapters.length} one="# chapter" other="# chapters" />
                </CardDescription>
                {!book.isLicensed && (
                  <span>
                    <Badge>{t`Open rules`}</Badge>
                  </span>
                )}
              </BookLink>
            </ShelfCard>
          ))}
        </ShelfGrid>
      )}
      {books.map((book) => (
        <BookAttribution key={book.bookId} book={book} />
      ))}
    </>
  );
}
