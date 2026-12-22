import { useLingui } from '@lingui/react/macro';
import { BookOpen, LockOpen, UserPlus } from 'lucide-react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link, useParams } from 'react-router';

import {
  Button,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  EmptyState,
  Field,
  SegmentedControl,
  SettingsSection,
  SettingsSectionBody,
} from '@lorewyrm/design-system';

import type { BookOption } from '../../books/book-owner-row';
import { BookOwnerSearch } from '../../books/book-owner-search';
import { systemIdOf } from '../../compendium/use-selected-system';
import { useLocale } from '../../i18n/locale-provider';
import { adminBooksPath, bookPath } from '../../routing/app-path';
import { choiceParameter, type UrlSchema, useUrlState } from '../../routing/url-state';
import { PageQueryBoundary } from '../page-query-boundary';
import type { adminBookQuery } from './__generated__/adminBookQuery.graphql';

const PeopleFilter = {
  Owners: 'owners' as PeopleFilter,
  Everyone: 'everyone' as PeopleFilter,
};
type PeopleFilter = 'owners' | 'everyone';

const peopleSchema: UrlSchema<{ people: PeopleFilter }> = {
  people: choiceParameter('people', Object.values(PeopleFilter), PeopleFilter.Owners),
};

function BookPeople({ book }: { book: BookOption }) {
  const { t } = useLingui();
  const [{ people: filter }, change] = useUrlState(peopleSchema);

  return (
    <SettingsSection
      title={t`People`}
      description={t`Who may unlock this book in their campaigns. Revoking it locks its content at once.`}
    >
      <BookOwnerSearch
        onlyBook={book}
        onlyOwners={filter === PeopleFilter.Owners}
        filter={
          <Field label={t`Show`}>
            <SegmentedControl
              value={filter}
              onValueChange={(value) => change({ people: value as PeopleFilter })}
              options={[
                { value: PeopleFilter.Owners, label: t`Has this book` },
                { value: PeopleFilter.Everyone, label: t`Everyone` },
              ]}
            />
          </Field>
        }
        emptyState={
          filter === PeopleFilter.Owners ? (
            <EmptyState
              icon={<UserPlus />}
              title={t`Not assigned to anyone yet`}
              description={t`Show everyone to assign this book to a person.`}
              action={<Button onClick={() => change({ people: PeopleFilter.Everyone })}>{t`Show everyone`}</Button>}
            />
          ) : null
        }
      />
    </SettingsSection>
  );
}

function BookDetail({ bookId }: { bookId: string }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const data = useLazyLoadQuery<adminBookQuery>(
    graphql`
      query adminBookQuery($systemId: String!, $locale: String!) {
        books(locale: $locale, includeOpen: true) {
          id
          name
          ruleSystemName
          isLicensed
          version
          entryCount
        }
        readableBooks(systemId: $systemId, locale: $locale) {
          bookId
        }
      }
    `,
    { systemId: systemIdOf(bookId), locale },
    { fetchPolicy: 'store-or-network' },
  );
  const book = data.books.find(({ id }) => id === bookId);

  if (!book) {
    return (
      <EmptyState
        icon={<BookOpen />}
        title={t`This book is not imported`}
        description={t`No content pack on this server has it.`}
        action={
          <Button asChild>
            <Link to={adminBooksPath}>{t`Back to the books`}</Link>
          </Button>
        }
      />
    );
  }

  const hasText = data.readableBooks.some((candidate) => candidate.bookId === bookId);

  return (
    <>
      <SettingsSection title={book.name} description={<Link to={adminBooksPath}>{t`All books`}</Link>}>
        <SettingsSectionBody>
          <DescriptionList>
            <DescriptionItem>
              <DescriptionTerm>{t`Rule system`}</DescriptionTerm>
              <DescriptionDetails>{book.ruleSystemName}</DescriptionDetails>
            </DescriptionItem>
            <DescriptionItem>
              <DescriptionTerm>{t`Version`}</DescriptionTerm>
              <DescriptionDetails>{book.version}</DescriptionDetails>
            </DescriptionItem>
            <DescriptionItem>
              <DescriptionTerm>{t`Entries`}</DescriptionTerm>
              <DescriptionDetails>{book.entryCount.toLocaleString(locale)}</DescriptionDetails>
            </DescriptionItem>
          </DescriptionList>
          {hasText && (
            <span>
              <Button asChild iconStart={<BookOpen aria-hidden />}>
                <Link to={bookPath(null, bookId)}>{t`Read the book`}</Link>
              </Button>
            </span>
          )}
        </SettingsSectionBody>
      </SettingsSection>
      {book.isLicensed ? (
        <BookPeople book={book} />
      ) : (
        <EmptyState
          icon={<LockOpen />}
          title={t`Open to everyone`}
          description={t`These are open rules. Nobody needs an assignment to read them.`}
        />
      )}
    </>
  );
}

export function AdminBook() {
  const { bookId = '' } = useParams();

  return (
    <PageQueryBoundary key={bookId}>
      <BookDetail bookId={bookId} />
    </PageQueryBoundary>
  );
}
