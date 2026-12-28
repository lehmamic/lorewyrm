import { useLingui } from '@lingui/react/macro';
import { BookOpen } from 'lucide-react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { EmptyState } from '@lorewyrm/design-system';

import { useIsAdministrator } from '../../account/use-is-administrator';
import { BookShelf } from '../../books/book-shelf';
import { useLocale } from '../../i18n/locale-provider';
import type { compendiumBooksQuery } from './__generated__/compendiumBooksQuery.graphql';

export type CompendiumBooksProps = { campaignId: string | null; systemId: string };

export function CompendiumBooks({ campaignId, systemId }: CompendiumBooksProps) {
  const { t } = useLingui();
  const isAdministrator = useIsAdministrator();
  const { locale } = useLocale();
  const shelfSystemId = campaignId ? null : systemId;
  const { readableBooks } = useLazyLoadQuery<compendiumBooksQuery>(
    graphql`
      query compendiumBooksQuery($campaignId: ID, $systemId: String, $locale: String!) {
        readableBooks(campaignId: $campaignId, systemId: $systemId, locale: $locale) {
          ...bookShelf_books
        }
      }
    `,
    { campaignId, systemId: shelfSystemId, locale },
    { fetchPolicy: 'store-or-network' },
  );

  if (readableBooks.length > 0) {
    return <BookShelf books={readableBooks} campaignId={campaignId} systemId={shelfSystemId} />;
  }

  return isAdministrator && campaignId === null ? (
    <EmptyState
      icon={<BookOpen />}
      title={t`No book with text imported`}
      description={t`Books appear here once a content pack with their text is imported for this rule system.`}
    />
  ) : (
    <EmptyState
      icon={<BookOpen />}
      title={t`No books to read`}
      description={
        campaignId === null
          ? t`There are no free rules with text for this rule system. You find other books in the campaigns that unlock them.`
          : t`There are no free rules with text for this rule system. Other books appear here once a game master has unlocked them in the campaign settings.`
      }
    />
  );
}
