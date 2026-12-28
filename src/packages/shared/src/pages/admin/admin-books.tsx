import { useLingui } from '@lingui/react/macro';
import { BookLock, BookOpen } from 'lucide-react';
import { graphql } from 'react-relay';
import { Link } from 'react-router';

import {
  BookCoverSize,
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
  Text,
  TextColor,
  TextElement,
} from '@lorewyrm/design-system';

import { BookCoverPicture } from '../../books/book-cover-picture';
import { BookOrigin, originSearch } from '../../books/book-origin';
import { useLocale } from '../../i18n/locale-provider';
import { useRevisitedQuery } from '../../relay/use-revisited-query';
import { adminBookPath, bookPath } from '../../routing/app-path';
import { PageQueryBoundary } from '../page-query-boundary';
import type { adminBooksQuery } from './__generated__/adminBooksQuery.graphql';
import { BookNameCell, ReadButton } from './admin-books.styled';

const uploadCommand = 'npm run packs:upload -- <folder> --target production';

type Owners = { ownerCount: number; ownerNames: readonly string[] };

function useOwnersText() {
  const { t } = useLingui();

  return ({ ownerCount, ownerNames }: Owners): string => {
    const others = ownerCount - ownerNames.length;
    const names = ownerNames.join(', ');

    if (ownerCount === 0) {
      return t`Nobody`;
    }
    return others > 0 ? t`${names} and ${others} more` : names;
  };
}

function BookText({ id, name, hasText }: { id: string; name: string; hasText: boolean }) {
  const { t } = useLingui();

  return hasText ? (
    <ReadButton asChild iconStart={<BookOpen aria-hidden />}>
      <Link to={bookPath(null, id, originSearch(BookOrigin.AdminBooks))} aria-label={t`Read ${name}`}>
        {t({ message: 'Read', context: 'open a book' })}
      </Link>
    </ReadButton>
  ) : (
    <Text as={TextElement.Span} color={TextColor.Muted}>
      {t`No text`}
    </Text>
  );
}

function BookTable() {
  const { t } = useLingui();
  const { locale } = useLocale();
  const ownersText = useOwnersText();
  const { books } = useRevisitedQuery<adminBooksQuery>(
    graphql`
      query adminBooksQuery($locale: String!) {
        books(locale: $locale) {
          id
          name
          ruleSystemName
          version
          entryCount
          ownerCount
          ownerNames
          coverImageId
          hasText
        }
      }
    `,
    { locale },
  );

  return (
    <>
      {books.length === 0 && (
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
              <TableHead>{t`Text`}</TableHead>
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
                  <BookNameCell>
                    <BookCoverPicture
                      bookId={book.id}
                      name={book.name}
                      coverImageId={book.coverImageId}
                      size={BookCoverSize.Thumbnail}
                    />
                    <TableRowAction asChild>
                      <Link to={adminBookPath(book.id)}>{book.name}</Link>
                    </TableRowAction>
                  </BookNameCell>
                </TableCell>
                <TableCell>
                  <BookText id={book.id} name={book.name} hasText={book.hasText} />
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
      description={t`Every licensed book on this server. Open a book to assign it to people.`}
    >
      <PageQueryBoundary>
        <BookTable />
      </PageQueryBoundary>
    </SettingsSection>
  );
}
