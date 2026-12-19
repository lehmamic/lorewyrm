import { useLingui } from '@lingui/react/macro';
import { type ReactNode, useDeferredValue, useState } from 'react';

import { Field, SearchInput, SettingsSectionBody, Skeleton } from '@dm-tool/design-system';

import { QueryBoundary } from '../relay/query-boundary';
import { BookOwnerList, type BookOwnerListProps } from './book-owner-list';
import { useDebouncedValue } from './use-debounced-value';

const searchDelay = 250;

type BookOwnerSearchProps = Omit<BookOwnerListProps, 'search'> & {
  filter?: ReactNode;
};

export function BookOwnerSearch({ filter, emptyState, ...list }: BookOwnerSearchProps) {
  const { t } = useLingui();
  const [search, setSearch] = useState('');
  const submitted = useDeferredValue(useDebouncedValue(search.trim(), searchDelay));

  return (
    <>
      <SettingsSectionBody>
        <Field
          label={t`Search people`}
          description={t`Emails are not verified: make sure you know who it is before you assign a book. Only people who have signed in once are listed.`}
        >
          <SearchInput
            value={search}
            onValueChange={setSearch}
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
        <BookOwnerList {...list} search={submitted} emptyState={submitted ? null : emptyState} />
      </QueryBoundary>
    </>
  );
}
