import { useLingui } from '@lingui/react/macro';
import { useDeferredValue, useState } from 'react';

import { Field, SearchInput, SettingsSection, SettingsSectionBody, Skeleton } from '@dm-tool/design-system';

import { BookOwnerList } from '../../books/book-owner-list';
import { useDebouncedValue } from '../../books/use-debounced-value';
import { QueryBoundary } from '../../relay/query-boundary';

const searchDelay = 250;

export function BookSettings() {
  const { t } = useLingui();
  const [search, setSearch] = useState('');
  const submitted = useDeferredValue(useDebouncedValue(search.trim(), searchDelay));

  return (
    <SettingsSection
      title={t`Books`}
      description={t`Assign licensed books to people, who then unlock them in their campaigns. Revoking a book locks its content at once.`}
    >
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
        <BookOwnerList search={submitted} />
      </QueryBoundary>
    </SettingsSection>
  );
}
