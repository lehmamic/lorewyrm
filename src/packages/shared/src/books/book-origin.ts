import { useLingui } from '@lingui/react/macro';

import { useIsAdministrator } from '../account/use-is-administrator';
import { systemIdOf, systemSearch } from '../compendium/use-selected-system';
import { adminBookPath, adminBooksPath, booksPath } from '../routing/app-path';
import {
  choiceParameter,
  type PagedSearch,
  pagedSearchSchema,
  type UrlSchema,
  urlSearchOf,
  useUrlState,
} from '../routing/url-state';

export const BookOrigin = {
  Shelf: 'shelf' as BookOrigin,
  AdminBooks: 'admin-books' as BookOrigin,
  AdminBook: 'admin-book' as BookOrigin,
};
export type BookOrigin = 'shelf' | 'admin-books' | 'admin-book';

export const readerSchema: UrlSchema<PagedSearch & { from: BookOrigin }> = {
  ...pagedSearchSchema,
  from: choiceParameter('from', Object.values(BookOrigin), BookOrigin.Shelf),
};

export function originSearch(from: BookOrigin): string {
  return urlSearchOf(readerSchema, { from });
}

export type BookReturn = { path: string; label: string; isShelf: boolean };

export function useBookReturn(campaignId: string | null, bookId: string): BookReturn {
  const { t } = useLingui();
  const isAdministrator = useIsAdministrator();
  const [{ from }] = useUrlState(readerSchema);

  if (isAdministrator && from !== BookOrigin.Shelf) {
    return {
      path: from === BookOrigin.AdminBook ? adminBookPath(bookId) : adminBooksPath,
      label: t`Back to the administration`,
      isShelf: false,
    };
  }

  return {
    path: booksPath(campaignId, campaignId ? undefined : systemSearch(systemIdOf(bookId))),
    label: t`Back to the books`,
    isShelf: true,
  };
}
