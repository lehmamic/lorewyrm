import { Plural, useLingui } from '@lingui/react/macro';
import { BookOpen, LibraryBig } from 'lucide-react';
import { Suspense, useDeferredValue } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link, useParams } from 'react-router';

import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardVariant,
  EmptyState,
  Heading,
  HeadingSize,
  SearchInput,
  Spinner,
} from '@dm-tool/design-system';

import { BookSearchResults, minimumBookSearchLength } from '../../books/book-search-results';
import { useCompendiumFilters } from '../../compendium/use-compendium-filters';
import { useSearchDraft } from '../../compendium/use-search-draft';
import { useLocale } from '../../i18n/locale-provider';
import { AppPath, campaignBookPath, campaignCompendiumPath, campaignPath } from '../../routing/app-path';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { CardGrid, Page } from '../page';
import { PageQueryBoundary } from '../page-query-boundary';
import type { booksPageQuery } from './__generated__/booksPageQuery.graphql';

function Books({ campaignId }: { campaignId: string }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { filters, setSearch } = useCompendiumFilters();
  const [draft, setDraft] = useSearchDraft(filters.search, setSearch);
  const search = useDeferredValue(filters.search);
  const data = useLazyLoadQuery<booksPageQuery>(
    graphql`
      query booksPageQuery($id: ID!, $locale: String!) {
        campaign(id: $id) {
          id
          name
        }
        readableBooks(campaignId: $id, locale: $locale) {
          bookId
          name
          isLicensed
          chapters {
            chapterId
          }
        }
      }
    `,
    { id: campaignId, locale },
    { fetchPolicy: 'store-or-network' },
  );

  if (!data.campaign) {
    return <ResourceNotFound backTo={AppPath.Campaigns} backLabel={t`Back to the campaigns`} />;
  }

  const books = data.readableBooks;

  return (
    <Page
      title={t`Books`}
      description={<Link to={campaignPath(campaignId)}>{data.campaign.name}</Link>}
      actions={
        <Button asChild iconStart={<LibraryBig aria-hidden />}>
          <Link to={campaignCompendiumPath(campaignId)}>{t`Compendium`}</Link>
        </Button>
      }
    >
      {books.length === 0 ? (
        <EmptyState
          icon={<BookOpen />}
          title={t`No books to read`}
          description={t`Books with text appear here once a game master has unlocked them in the campaign settings.`}
        />
      ) : (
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
              <BookSearchResults campaignId={campaignId} bookId={null} search={search} />
            </Suspense>
          ) : (
            <CardGrid>
              {books.map((book) => (
                <Card key={book.bookId} asChild variant={CardVariant.Interactive}>
                  <Link to={campaignBookPath(campaignId, book.bookId)}>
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
      )}
    </Page>
  );
}

export function BooksPage() {
  const { campaignId = '' } = useParams();

  return (
    <PageQueryBoundary key={campaignId}>
      <Books campaignId={campaignId} />
    </PageQueryBoundary>
  );
}
