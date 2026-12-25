import { useLingui } from '@lingui/react/macro';
import { SearchX } from 'lucide-react';
import { graphql, useLazyLoadQuery, usePaginationFragment } from 'react-relay';
import { Link } from 'react-router';

import { Button, EmptyState, Text, TextColor } from '@lorewyrm/design-system';

import { useIsAdministrator } from '../account/use-is-administrator';
import { useLocale } from '../i18n/locale-provider';
import { useMeasures } from '../measures/use-measures';
import { useRefreshLoadedPages } from '../relay/use-refresh-loaded-pages';
import { bookSectionPath } from '../routing/app-path';
import { useLoadedPages } from '../routing/url-state';
import type { bookSearchResults_query$key } from './__generated__/bookSearchResults_query.graphql';
import type { bookSearchResultsPaginationQuery } from './__generated__/bookSearchResultsPaginationQuery.graphql';
import type { bookSearchResultsQuery } from './__generated__/bookSearchResultsQuery.graphql';
import { HitList, HitMark, HitPlace, HitRow, HitSnippet } from './book-search-results.styled';
import { splitMatches } from './split-matches';

const pageSize = 20;
const maximumRequest = 100;

export const minimumBookSearchLength = 2;

const bookHitsFragment = graphql`
  fragment bookSearchResults_query on Query
  @argumentDefinitions(
    campaignId: { type: "ID" }
    systemId: { type: "String" }
    bookId: { type: "String" }
    search: { type: "String!" }
    locale: { type: "String!" }
    count: { type: "Int", defaultValue: 20 }
    cursor: { type: "String" }
  )
  @refetchable(queryName: "bookSearchResultsPaginationQuery") {
    searchBooks(
      campaignId: $campaignId
      systemId: $systemId
      bookId: $bookId
      search: $search
      locale: $locale
      first: $count
      after: $cursor
    ) @connection(key: "bookSearchResults_searchBooks") {
      edges {
        node {
          bookId
          bookName
          chapterId
          chapterTitle
          sectionId
          sectionTitle
          page
          snippet
        }
      }
    }
  }
`;

export type BookSearchResultsProps = {
  campaignId: string | null;
  systemId: string | null;
  bookId: string | null;
  search: string;
  linkSearch?: string;
  page: number;
  onPageChange: (page: number) => void;
};

export function BookSearchResults({
  campaignId,
  systemId,
  bookId,
  search,
  linkSearch,
  page,
  onPageChange,
}: BookSearchResultsProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const measures = useMeasures();
  const isAdministrator = useIsAdministrator();
  const query = useLazyLoadQuery<bookSearchResultsQuery>(
    graphql`
      query bookSearchResultsQuery(
        $campaignId: ID
        $systemId: String
        $bookId: String
        $search: String!
        $locale: String!
      ) {
        ...bookSearchResults_query
          @arguments(campaignId: $campaignId, systemId: $systemId, bookId: $bookId, search: $search, locale: $locale)
      }
    `,
    { campaignId, systemId, bookId, search, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const { data, loadNext, hasNext, isLoadingNext } = usePaginationFragment<
    bookSearchResultsPaginationQuery,
    bookSearchResults_query$key
  >(bookHitsFragment, query);
  const hits = data.searchBooks?.edges?.map((edge) => edge.node) ?? [];
  const loadMore = useLoadedPages({
    listKey: search,
    page,
    onPageChange,
    loaded: hits.length,
    hasNext,
    isLoadingNext,
    loadNext,
    pageSize,
    maximumRequest,
  });
  useRefreshLoadedPages({ fragment: bookHitsFragment, query, loaded: hits.length, pageSize, maximumRequest });

  const shownSnippet = (snippet: string) => {
    const converted = measures.text(snippet);
    const isFound = (text: string) => splitMatches(text, search).some(({ isMatch }) => isMatch);
    return isFound(snippet) && !isFound(converted) ? snippet : converted;
  };

  if (hits.length === 0) {
    return (
      <EmptyState
        icon={<SearchX />}
        title={t`Nothing found`}
        description={
          bookId || (isAdministrator && campaignId === null)
            ? t`Try another word.`
            : campaignId === null
              ? t`Try another word. Without a campaign only the free rules are searched.`
              : t`Only the free rules and the books that are unlocked in this campaign are searched.`
        }
      />
    );
  }

  return (
    <>
      <HitList aria-label={t`Search results`}>
        {hits.map((hit) => (
          <HitRow key={`${hit.bookId}/${hit.chapterId}/${hit.sectionId}`}>
            <Link to={bookSectionPath(campaignId, hit.bookId, hit.chapterId, hit.sectionId, linkSearch)}>
              {hit.sectionTitle}
            </Link>
            <HitPlace>
              {[bookId ? null : hit.bookName, hit.chapterTitle, hit.page ? t`page ${hit.page}` : null]
                .filter(Boolean)
                .join(' \u00b7 ')}
            </HitPlace>
            <HitSnippet>
              {splitMatches(shownSnippet(hit.snippet), search).map((part, index) =>
                part.isMatch ? <HitMark key={index}>{part.text}</HitMark> : part.text,
              )}
            </HitSnippet>
          </HitRow>
        ))}
      </HitList>
      {hasNext ? (
        <Button isLoading={isLoadingNext} onClick={loadMore}>
          {t`Load more`}
        </Button>
      ) : (
        <Text color={TextColor.Muted}>{t`No more results`}</Text>
      )}
    </>
  );
}
