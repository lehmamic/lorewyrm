import { Plural, useLingui } from '@lingui/react/macro';
import { Suspense, useDeferredValue } from 'react';
import { graphql, useFragment } from 'react-relay';
import { Link } from 'react-router';

import {
  Badge,
  Card,
  CardDescription,
  CardVariant,
  Heading,
  HeadingSize,
  SearchInput,
  Spinner,
} from '@lorewyrm/design-system';

import { CardGrid } from '../pages/page';
import { bookPath } from '../routing/app-path';
import { pagedSearchSchema, UrlHistory, useSearchField, useUrlState } from '../routing/url-state';
import type { bookShelf_books$key } from './__generated__/bookShelf_books.graphql';
import { BookAttribution } from './book-attribution';
import { BookSearchResults, minimumBookSearchLength } from './book-search-results';

export type BookShelfProps = {
  books: bookShelf_books$key;
  campaignId: string | null;
  systemId: string | null;
};

export function BookShelf({ books: booksKey, campaignId, systemId }: BookShelfProps) {
  const { t } = useLingui();
  const [state, change] = useUrlState(pagedSearchSchema);
  const [draft, setDraft] = useSearchField(state.search, change);
  const { search, page } = useDeferredValue(state);
  const books = useFragment(
    graphql`
      fragment bookShelf_books on ReadableBook @relay(plural: true) {
        bookId
        name
        isLicensed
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
        <CardGrid>
          {books.map((book) => (
            <Card key={book.bookId} asChild variant={CardVariant.Interactive}>
              <Link to={bookPath(campaignId, book.bookId)}>
                <Heading level={2} size={HeadingSize.Medium}>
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
              </Link>
            </Card>
          ))}
        </CardGrid>
      )}
      {books.map((book) => (
        <BookAttribution key={book.bookId} book={book} />
      ))}
    </>
  );
}
