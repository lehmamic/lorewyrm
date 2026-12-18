import { useLingui } from '@lingui/react/macro';
import { BookLock, UserSearch } from 'lucide-react';
import { graphql, useLazyLoadQuery, usePaginationFragment } from 'react-relay';

import { Button, EmptyState, SettingsSectionBody, SettingsSectionFooter } from '@dm-tool/design-system';

import { useLocale } from '../i18n/locale-provider';
import type { bookOwnerList_query$key } from './__generated__/bookOwnerList_query.graphql';
import type { bookOwnerListPaginationQuery } from './__generated__/bookOwnerListPaginationQuery.graphql';
import type { bookOwnerListQuery } from './__generated__/bookOwnerListQuery.graphql';
import { type BookOption, BookOwnerRow } from './book-owner-row';

const pageSize = 20;

function BookOwners({ query, books }: { query: bookOwnerList_query$key; books: readonly BookOption[] }) {
  const { t } = useLingui();
  const { data, loadNext, hasNext, isLoadingNext } = usePaginationFragment<
    bookOwnerListPaginationQuery,
    bookOwnerList_query$key
  >(
    graphql`
      fragment bookOwnerList_query on Query
      @argumentDefinitions(
        search: { type: "String" }
        count: { type: "Int", defaultValue: 20 }
        cursor: { type: "String" }
      )
      @refetchable(queryName: "bookOwnerListPaginationQuery") {
        bookOwners(search: $search, first: $count, after: $cursor)
          @connection(key: "bookOwnerList_bookOwners", filters: ["search"]) {
          totalCount
          edges {
            node {
              id
              ...bookOwnerRow_owner
            }
          }
        }
      }
    `,
    query,
  );
  const owners = data.bookOwners?.edges?.map((edge) => edge.node) ?? [];
  const shown = owners.length;
  const total = data.bookOwners?.totalCount ?? shown;

  if (shown === 0) {
    return (
      <SettingsSectionBody>
        <EmptyState
          icon={<UserSearch />}
          title={t`No user found`}
          description={t`Try another name or email. People appear here after they have signed in once.`}
        />
      </SettingsSectionBody>
    );
  }

  return (
    <>
      {owners.map((owner) => (
        <BookOwnerRow key={owner.id} owner={owner} books={books} />
      ))}
      {hasNext && (
        <SettingsSectionFooter hint={t`${shown} of ${total} users`}>
          <Button isLoading={isLoadingNext} onClick={() => loadNext(pageSize)}>
            {t`Load more`}
          </Button>
        </SettingsSectionFooter>
      )}
    </>
  );
}

export function BookOwnerList({ search }: { search: string }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const data = useLazyLoadQuery<bookOwnerListQuery>(
    graphql`
      query bookOwnerListQuery($locale: String!, $search: String) {
        books(locale: $locale) {
          id
          name
        }
        ...bookOwnerList_query @arguments(search: $search)
      }
    `,
    { locale, search: search || null },
    { fetchPolicy: 'store-and-network' },
  );

  return (
    <>
      {data.books.length === 0 && (
        <SettingsSectionBody>
          <EmptyState
            icon={<BookLock />}
            title={t`No books yet`}
            description={t`Books come from imported content packs. Upload a pack with a book first.`}
          />
        </SettingsSectionBody>
      )}
      <BookOwners query={data} books={data.books} />
    </>
  );
}
