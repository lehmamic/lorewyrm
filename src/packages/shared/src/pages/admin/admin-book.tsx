import { useLingui } from '@lingui/react/macro';
import { BookOpen, UserPlus } from 'lucide-react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link, useParams } from 'react-router';

import {
  BookCoverSize,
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
  Text,
  TextColor,
} from '@lorewyrm/design-system';

import { BookCoverPicture } from '../../books/book-cover-picture';
import { BookOrigin, originSearch } from '../../books/book-origin';
import type { BookOption } from '../../books/book-owner-row';
import { BookOwnerSearch } from '../../books/book-owner-search';
import { useLocale } from '../../i18n/locale-provider';
import { adminBooksPath, bookPath } from '../../routing/app-path';
import { TextLink } from '../../routing/text-link.styled';
import { choiceParameter, type UrlSchema, useUrlState } from '../../routing/url-state';
import { PageQueryBoundary } from '../page-query-boundary';
import type { adminBookQuery } from './__generated__/adminBookQuery.graphql';
import { BookFacts, BookFactsBody, BookFactsCover } from './admin-book.styled';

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

function OpenToEveryone() {
  const { t } = useLingui();

  return (
    <SettingsSection title={t`People`}>
      <SettingsSectionBody>
        <Text color={TextColor.Muted}>{t`This book is open to everyone and needs no assignment.`}</Text>
      </SettingsSectionBody>
    </SettingsSection>
  );
}

function BookDetail({ bookId }: { bookId: string }) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const data = useLazyLoadQuery<adminBookQuery>(
    graphql`
      query adminBookQuery($locale: String!) {
        books(locale: $locale, includeOpen: true) {
          id
          isLicensed
          name
          ruleSystemName
          version
          entryCount
          coverImageId
          hasText
        }
      }
    `,
    { locale },
    { fetchPolicy: 'store-or-network' },
  );
  const book = data.books.find(({ id }) => id === bookId);

  if (!book) {
    return (
      <EmptyState
        icon={<BookOpen />}
        title={t`This book is not imported`}
        description={t`No active content pack on this server has it.`}
        action={
          <Button asChild>
            <Link to={adminBooksPath}>{t`Back to the books`}</Link>
          </Button>
        }
      />
    );
  }

  return (
    <>
      <SettingsSection title={book.name} description={<TextLink to={adminBooksPath}>{t`All books`}</TextLink>}>
        <SettingsSectionBody>
          <BookFacts>
            <BookFactsCover>
              <BookCoverPicture
                bookId={book.id}
                name={book.name}
                coverImageId={book.coverImageId}
                size={BookCoverSize.Shelf}
              />
            </BookFactsCover>
            <BookFactsBody>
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
              {book.hasText ? (
                <Button asChild iconStart={<BookOpen aria-hidden />}>
                  <Link to={bookPath(null, bookId, originSearch(BookOrigin.AdminBook))}>{t`Read the book`}</Link>
                </Button>
              ) : (
                <Text color={TextColor.Muted}>
                  {t`This book has no text to read. The active content packs bring only its entries.`}
                </Text>
              )}
            </BookFactsBody>
          </BookFacts>
        </SettingsSectionBody>
      </SettingsSection>
      {book.isLicensed ? <BookPeople book={book} /> : <OpenToEveryone />}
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
