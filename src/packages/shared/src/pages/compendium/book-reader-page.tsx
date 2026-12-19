import { useLingui } from '@lingui/react/macro';
import { Suspense, useDeferredValue, useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link, Navigate, useParams } from 'react-router';

import { Heading, HeadingSize, SearchInput, Spinner } from '@dm-tool/design-system';

import { BookOutline } from '../../books/book-outline';
import { type BookPosition, useBookPosition } from '../../books/book-position';
import { BookSearchResults, minimumBookSearchLength } from '../../books/book-search-results';
import { BookSectionView } from '../../books/book-section-view';
import { useDebouncedValue } from '../../books/use-debounced-value';
import { systemIdOf, systemSearch } from '../../compendium/use-selected-system';
import { useLocale } from '../../i18n/locale-provider';
import { bookSectionPath, booksPath } from '../../routing/app-path';
import { ResourceNotFound } from '../not-found/resource-not-found';
import { PageQueryBoundary } from '../page-query-boundary';
import {
  WorkspaceContent,
  WorkspaceHeader,
  WorkspaceRoot,
  WorkspaceSidebar,
  WorkspaceSubtitle,
} from '../workspace.styled';
import type { bookReaderPageQuery } from './__generated__/bookReaderPageQuery.graphql';
import { ReaderPanel } from './book-reader-page.styled';

const searchDelay = 250;

type ReaderProps = { campaignId: string | null; bookId: string; chapterId?: string; sectionId?: string };

function Reader({ campaignId, bookId, chapterId, sectionId }: ReaderProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const systemId = campaignId ? null : systemIdOf(bookId);
  const shelfPath = booksPath(campaignId, systemId ? systemSearch(systemId) : undefined);
  const { readPosition } = useBookPosition(campaignId, bookId);
  const [firstSection] = useState(`${chapterId}/${sectionId}`);
  const [hasMoved, setHasMoved] = useState(false);
  const [draft, setDraft] = useState('');
  const search = useDeferredValue(useDebouncedValue(draft.trim(), searchDelay));
  const data = useLazyLoadQuery<bookReaderPageQuery>(
    graphql`
      query bookReaderPageQuery($campaignId: ID, $systemId: String, $locale: String!) {
        readableBooks(campaignId: $campaignId, systemId: $systemId, locale: $locale) {
          bookId
          name
          chapters {
            chapterId
            sections {
              sectionId
            }
          }
          ...bookOutline_book
        }
      }
    `,
    { campaignId, systemId, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const book = data.readableBooks.find((candidate) => candidate.bookId === bookId);

  if (!hasMoved && firstSection !== `${chapterId}/${sectionId}`) {
    setHasMoved(true);
  }

  if (!book) {
    return <ResourceNotFound backTo={shelfPath} backLabel={t`Back to the books`} />;
  }

  if (!chapterId || !sectionId) {
    const sections: BookPosition[] = book.chapters.flatMap((chapter) =>
      chapter.sections.map((section) => ({ chapterId: chapter.chapterId, sectionId: section.sectionId })),
    );
    const saved = readPosition();
    const start =
      sections.find((section) => section.chapterId === saved?.chapterId && section.sectionId === saved.sectionId) ??
      sections[0];

    return start ? (
      <Navigate to={bookSectionPath(campaignId, bookId, start.chapterId, start.sectionId)} replace />
    ) : (
      <ResourceNotFound backTo={shelfPath} backLabel={t`Back to the books`} />
    );
  }

  return (
    <WorkspaceRoot>
      <WorkspaceSidebar>
        <WorkspaceHeader>
          <Heading level={2} size={HeadingSize.Medium}>
            {book.name}
          </Heading>
          <WorkspaceSubtitle>
            <Link to={shelfPath}>{t`All books`}</Link>
          </WorkspaceSubtitle>
        </WorkspaceHeader>
        <SearchInput
          value={draft}
          onValueChange={setDraft}
          placeholder={t`Search in this book`}
          aria-label={t`Search in this book`}
          clearLabel={t`Clear the search`}
        />
        <ReaderPanel>
          {search.length >= minimumBookSearchLength ? (
            <Suspense fallback={<Spinner label={t`Searching`} />}>
              <BookSearchResults campaignId={campaignId} systemId={systemId} bookId={bookId} search={search} />
            </Suspense>
          ) : (
            <BookOutline book={book} campaignId={campaignId} chapterId={chapterId} />
          )}
        </ReaderPanel>
      </WorkspaceSidebar>
      <WorkspaceContent>
        <PageQueryBoundary key={`${chapterId}/${sectionId}`}>
          <BookSectionView
            campaignId={campaignId}
            bookId={bookId}
            chapterId={chapterId}
            sectionId={sectionId}
            moveFocus={hasMoved}
          />
        </PageQueryBoundary>
      </WorkspaceContent>
    </WorkspaceRoot>
  );
}

export function BookReaderPage() {
  const { campaignId = null, bookId = '', chapterId, sectionId } = useParams();

  return (
    <PageQueryBoundary key={`${campaignId}/${bookId}`}>
      <Reader campaignId={campaignId} bookId={bookId} chapterId={chapterId} sectionId={sectionId} />
    </PageQueryBoundary>
  );
}
