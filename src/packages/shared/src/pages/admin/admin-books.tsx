import { useLingui } from '@lingui/react/macro';
import { BookLock } from 'lucide-react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link } from 'react-router';

import {
  EmptyState,
  SettingsSection,
  SettingsSectionBody,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowAction,
} from '@lorewyrm/design-system';

import { useLocale } from '../../i18n/locale-provider';
import { adminBookPath } from '../../routing/app-path';
import { PageQueryBoundary } from '../page-query-boundary';
import type { adminBooksQuery } from './__generated__/adminBooksQuery.graphql';

const uploadCommand = 'npm run packs:upload -- <folder> --target production';

type Owners = { isLicensed: boolean; ownerCount: number; ownerNames: readonly string[] };

function useOwnersText() {
  const { t } = useLingui();

  return ({ isLicensed, ownerCount, ownerNames }: Owners): string => {
    if (!isLicensed) {
      return t`Open to everyone`;
    }

    const others = ownerCount - ownerNames.length;
    const names = ownerNames.join(', ');

    if (ownerCount === 0) {
      return t`Nobody`;
    }
    return others > 0 ? t`${names} and ${others} more` : names;
  };
}

function BookTable() {
  const { t } = useLingui();
  const { locale } = useLocale();
  const ownersText = useOwnersText();
  const { books } = useLazyLoadQuery<adminBooksQuery>(
    graphql`
      query adminBooksQuery($locale: String!) {
        books(locale: $locale, includeOpen: true) {
          id
          name
          ruleSystemName
          isLicensed
          version
          entryCount
          ownerCount
          ownerNames
        }
      }
    `,
    { locale },
    { fetchPolicy: 'store-and-network' },
  );
  const hasBook = books.some(({ isLicensed }) => isLicensed);

  return (
    <>
      {!hasBook && (
        <SettingsSectionBody>
          <EmptyState
            icon={<BookLock />}
            title={t`No book imported`}
            description={
              <>
                {t`Books come from content packs. Upload one from a clone of the repository:`}{' '}
                <code>{uploadCommand}</code>
              </>
            }
          />
        </SettingsSectionBody>
      )}
      {books.length > 0 && (
        <Table aria-label={t`Books`}>
          <TableHeader>
            <TableRow>
              <TableHead>{t`Name`}</TableHead>
              <TableHead>{t`Rule system`}</TableHead>
              <TableHead>{t`Version`}</TableHead>
              <TableHead numeric>{t`Entries`}</TableHead>
              <TableHead>{t`Assigned to`}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {books.map((book) => (
              <TableRow key={book.id} interactive>
                <TableCell>
                  <TableRowAction asChild>
                    <Link to={adminBookPath(book.id)}>{book.name}</Link>
                  </TableRowAction>
                </TableCell>
                <TableCell>{book.ruleSystemName}</TableCell>
                <TableCell>{book.version}</TableCell>
                <TableCell numeric>{book.entryCount.toLocaleString(locale)}</TableCell>
                <TableCell>{ownersText(book)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </>
  );
}

export function AdminBooks() {
  const { t } = useLingui();

  return (
    <SettingsSection
      title={t`Books`}
      description={t`Every book and open rule set on this server. Open a book to assign it to people.`}
    >
      <PageQueryBoundary>
        <BookTable />
      </PageQueryBoundary>
    </SettingsSection>
  );
}
