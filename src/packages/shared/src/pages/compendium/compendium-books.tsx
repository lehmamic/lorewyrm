import { graphql, useLazyLoadQuery } from 'react-relay';

import { BookShelf } from '../../books/book-shelf';
import { NoBooks } from '../../books/no-books';
import { useLocale } from '../../i18n/locale-provider';
import { pagedSearchSchema, useUrlState } from '../../routing/url-state';
import type { compendiumBooksQuery } from './__generated__/compendiumBooksQuery.graphql';

export type CompendiumBooksProps = { campaignId: string | null; systemId: string };

export function CompendiumBooks({ campaignId, systemId }: CompendiumBooksProps) {
  const { locale } = useLocale();
  const [state, change] = useUrlState(pagedSearchSchema);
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

  return readableBooks.length > 0 ? (
    <BookShelf books={readableBooks} campaignId={campaignId} systemId={shelfSystemId} state={state} change={change} />
  ) : (
    <NoBooks campaignId={campaignId} />
  );
}
