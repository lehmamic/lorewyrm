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
} from '@dm-tool/design-system';

import { useCompendiumFilters } from '../compendium/use-compendium-filters';
import { useSearchDraft } from '../compendium/use-search-draft';
import { CardGrid } from '../pages/page';
import { bookPath } from '../routing/app-path';
import type { bookShelf_books$key } from './__generated__/bookShelf_books.graphql';
import { BookSearchResults, minimumBookSearchLength } from './book-search-results';

export type BookShelfProps = {
  books: bookShelf_books$key;
  campaignId: string | null;
  systemId: string | null;
};

export function BookShelf({ books: booksKey, campaignId, systemId }: BookShelfProps) {
  const { t } = useLingui();
  const { filters, setSearch } = useCompendiumFilters();
  const [draft, setDraft] = useSearchDraft(filters.search, setSearch);
  const search = useDeferredValue(filters.search);
  const books = useFragment(
    graphql`
      fragment bookShelf_books on ReadableBook @relay(plural: true) {
        bookId
        name
        isLicensed
        chapters {
          chapterId
        }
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
          <BookSearchResults campaignId={campaignId} systemId={systemId} bookId={null} search={search} />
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
    </>
  );
}
