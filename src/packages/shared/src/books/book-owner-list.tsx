import { useLingui } from '@lingui/react/macro';
import { BookLock, UserSearch } from 'lucide-react';
import type { ReactNode } from 'react';
import { graphql, useLazyLoadQuery, usePaginationFragment } from 'react-relay';

import { Button, EmptyState, SettingsSectionBody, SettingsSectionFooter } from '@lorewyrm/design-system';

import { useLocale } from '../i18n/locale-provider';
import { useRefreshLoadedPages } from '../relay/use-refresh-loaded-pages';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import { useLoadedPages } from '../routing/url-state';
import type { bookOwnerList_query$key } from './__generated__/bookOwnerList_query.graphql';
import type { bookOwnerListBooksQuery } from './__generated__/bookOwnerListBooksQuery.graphql';
import type { bookOwnerListPaginationQuery } from './__generated__/bookOwnerListPaginationQuery.graphql';
import type { bookOwnerListQuery } from './__generated__/bookOwnerListQuery.graphql';
import { type BookOption, BookOwnerRow } from './book-owner-row';

const pageSize = 20;
const maximumRequest = 100;

const bookOwnersFragment = graphql`
  fragment bookOwnerList_query on Query
  @argumentDefinitions(
    search: { type: "String" }
    bookId: { type: "ID" }
    count: { type: "Int", defaultValue: 20 }
    cursor: { type: "String" }
  )
  @refetchable(queryName: "bookOwnerListPaginationQuery") {
    bookOwners(search: $search, bookId: $bookId, first: $count, after: $cursor)
      @connection(key: "bookOwnerList_bookOwners", filters: ["search", "bookId"]) {
      totalCount
      edges {
        node {
          id
          ...bookOwnerRow_owner
        }
      }
    }
  }
`;

type BookOwnersProps = {
  query: bookOwnerList_query$key;
  books: readonly BookOption[];
  onlyBook: BookOption | null;
  emptyState: ReactNode;
  listKey: string;
  page: number;
  onPageChange: (page: number) => void;
};

function BookOwners({ query, books, onlyBook, emptyState, listKey, page, onPageChange }: BookOwnersProps) {
  const { t } = useLingui();
  const { data, loadNext, hasNext, isLoadingNext } = usePaginationFragment<
    bookOwnerListPaginationQuery,
    bookOwnerList_query$key
  >(bookOwnersFragment, query);
  const owners = data.bookOwners?.edges?.map((edge) => edge.node) ?? [];
  const shown = owners.length;
  const total = data.bookOwners?.totalCount ?? shown;
  const loadMore = useLoadedPages({
    listKey,
    page,
    onPageChange,
    loaded: shown,
    hasNext,
    isLoadingNext,
    loadNext,
    pageSize,
    maximumRequest,
  });
  useRefreshLoadedPages({ fragment: bookOwnersFragment, query, loaded: shown, pageSize, maximumRequest });

  if (shown === 0) {
    return (
      <SettingsSectionBody>
        {emptyState ?? (
          <EmptyState
            icon={<UserSearch />}
            title={t`No user found`}
            description={t`Try another name or email. People appear here after they have signed in once.`}
          />
        )}
      </SettingsSectionBody>
    );
  }

  return (
    <>
      {owners.map((owner) => (
        <BookOwnerRow key={owner.id} owner={owner} books={books} onlyBook={onlyBook} />
      ))}
      {hasNext && (
        <SettingsSectionFooter hint={t`${shown} of ${total} users`}>
          <Button isLoading={isLoadingNext} onClick={loadMore}>
            {t`Load more`}
          </Button>
        </SettingsSectionFooter>
      )}
    </>
  );
}

export type BookOwnerListProps = {
  search: string;
  page: number;
  onPageChange: (page: number) => void;
  onlyBook?: BookOption | null;
  onlyOwners?: boolean;
  emptyState?: ReactNode;
};

export function BookOwnerList({
  search,
  page,
  onPageChange,
  onlyBook = null,
  onlyOwners = false,
  emptyState = null,
}: BookOwnerListProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { books } = useLazyLoadQuery<bookOwnerListBooksQuery>(
    graphql`
      query bookOwnerListBooksQuery($locale: String!) {
        books(locale: $locale) {
          id
          name
        }
      }
    `,
    { locale },
    { fetchPolicy: 'store-or-network' },
  );
  const bookId = onlyOwners && onlyBook ? onlyBook.id : null;
  const data = useRevisitedQuery<bookOwnerListQuery>(
    graphql`
      query bookOwnerListQuery($search: String, $bookId: ID) {
        ...bookOwnerList_query @arguments(search: $search, bookId: $bookId)
      }
    `,
    { search: search || null, bookId },
  );

  return (
    <>
      {!onlyBook && books.length === 0 && (
        <SettingsSectionBody>
          <EmptyState
            icon={<BookLock />}
            title={t`No book imported`}
            description={t`Books come from content packs. Import one first, then assign it here.`}
          />
        </SettingsSectionBody>
      )}
      <BookOwners
        query={data}
        books={books}
        onlyBook={onlyBook}
        emptyState={emptyState}
        listKey={`${bookId}:${search}`}
        page={page}
        onPageChange={onPageChange}
      />
    </>
  );
}
