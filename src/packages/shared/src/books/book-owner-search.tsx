import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useDeferredValue } from 'react';

import { Field, SearchInput, SettingsSectionBody, Skeleton } from '@lorewyrm/design-system';

import { QueryBoundary } from '../relay/query-boundary';
import { pagedSearchSchema, UrlHistory, useSearchField, useUrlState } from '../routing/url-state';
import { BookOwnerList, type BookOwnerListProps } from './book-owner-list';

type BookOwnerSearchProps = Omit<BookOwnerListProps, 'search' | 'page' | 'onPageChange'> & {
  filter?: ReactNode;
};

export function BookOwnerSearch({ filter, emptyState, ...list }: BookOwnerSearchProps) {
  const { t } = useLingui();
  const [state, change] = useUrlState(pagedSearchSchema);
  const [draft, setDraft] = useSearchField(state.search, change);
  const { search, page } = useDeferredValue(state);

  return (
    <>
      <SettingsSectionBody>
        <Field
          label={t`Search people`}
          description={t`Emails are not verified: make sure you know who it is before you assign a book. Only people who have signed in once are listed.`}
        >
          <SearchInput
            value={draft}
            onValueChange={setDraft}
            placeholder={t`Name or email`}
            clearLabel={t`Clear the search`}
          />
        </Field>
        {filter}
      </SettingsSectionBody>
      <QueryBoundary
        fallback={
          <SettingsSectionBody>
            <Skeleton height="var(--space-6)" />
            <Skeleton height="var(--space-6)" />
          </SettingsSectionBody>
        }
        errorFallback={
          <SettingsSectionBody>{t`The list could not be loaded. Reload the page to try again.`}</SettingsSectionBody>
        }
      >
        <BookOwnerList
          {...list}
          search={search}
          page={page}
          onPageChange={(next) => change({ page: next }, { history: UrlHistory.Replace })}
          emptyState={search ? null : emptyState}
        />
      </QueryBoundary>
    </>
  );
}
