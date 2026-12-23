import { useLingui } from '@lingui/react/macro';

import { SettingsSection } from '@lorewyrm/design-system';

import { BookOwnerSearch } from '../../books/book-owner-search';

export function AdminUsers() {
  const { t } = useLingui();

  return (
    <SettingsSection
      title={t`People`}
      description={t`Assign licensed books to people, who then unlock them in their campaigns. Revoking a book locks its content at once.`}
    >
      <BookOwnerSearch />
    </SettingsSection>
  );
}
