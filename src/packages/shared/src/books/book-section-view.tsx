import { useLingui } from '@lingui/react/macro';
import { ArrowLeft, ArrowRight, BookLock } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link } from 'react-router';

import { Badge, Button, EmptyState, Heading } from '@dm-tool/design-system';

import { useIsAdministrator } from '../account/use-is-administrator';
import { systemIdOf, systemSearch } from '../compendium/use-selected-system';
import { useLocale } from '../i18n/locale-provider';
import { useImageUrl } from '../images/image-url-context';
import { MarkdownText } from '../markdown/markdown-text';
import { bookSectionPath, booksPath } from '../routing/app-path';
import type { bookSectionViewQuery } from './__generated__/bookSectionViewQuery.graphql';
import { transformBookUrl } from './book-link';
import { useBookPosition } from './book-position';
import { SectionArticle, SectionHeader, SectionMeta, SectionNavigation } from './book-section-view.styled';

export type BookSectionViewProps = {
  campaignId: string | null;
  bookId: string;
  chapterId: string;
  sectionId: string;
  moveFocus: boolean;
};

export function BookSectionView({ campaignId, bookId, chapterId, sectionId, moveFocus }: BookSectionViewProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const imageUrl = useImageUrl();
  const isAdministrator = useIsAdministrator();
  const { savePosition } = useBookPosition(campaignId, bookId);
  const title = useRef<HTMLHeadingElement>(null);
  const { bookSection: section } = useLazyLoadQuery<bookSectionViewQuery>(
    graphql`
      query bookSectionViewQuery(
        $campaignId: ID
        $bookId: String!
        $chapterId: String!
        $sectionId: String!
        $locale: String!
      ) {
        bookSection(
          campaignId: $campaignId
          bookId: $bookId
          chapterId: $chapterId
          sectionId: $sectionId
          locale: $locale
        ) {
          chapterTitle
          title
          text
          language
          page
          images {
            file
            imageId
            campaignId
          }
          previous {
            chapterId
            sectionId
            title
          }
          next {
            chapterId
            sectionId
            title
          }
        }
      }
    `,
    { campaignId, bookId, chapterId, sectionId, locale },
    { fetchPolicy: 'store-or-network' },
  );
  const exists = section != null;

  useEffect(() => {
    if (!exists) {
      return;
    }

    savePosition({ chapterId, sectionId });

    if (moveFocus) {
      document.documentElement.scrollTop = 0;
      title.current?.focus({ preventScroll: true });
    }
  }, [exists, chapterId, sectionId, savePosition, moveFocus]);

  if (!section) {
    return (
      <EmptyState
        icon={<BookLock />}
        title={t`This section is not available`}
        description={
          isAdministrator
            ? t`It does not exist, or its book is no longer imported.`
            : t`It does not exist, or its book is not unlocked in this campaign.`
        }
        action={
          <Button asChild>
            <Link
              to={booksPath(campaignId, campaignId ? undefined : systemSearch(systemIdOf(bookId)))}
            >{t`Back to the books`}</Link>
          </Button>
        }
      />
    );
  }

  const context = {
    campaignId,
    bookId,
    images: section.images,
    imageUrl,
  };
  const { previous, next, page } = section;

  return (
    <SectionArticle>
      <SectionHeader>
        <SectionMeta>
          {section.chapterTitle}
          {page && ` \u00b7 ${t`page ${page}`}`}
          {section.language !== locale && <Badge>{t`Not translated`}</Badge>}
        </SectionMeta>
        <Heading level={1} ref={title} tabIndex={-1}>
          {section.title}
        </Heading>
      </SectionHeader>
      <MarkdownText urlTransform={(url) => transformBookUrl(url, context)}>{section.text}</MarkdownText>
      <SectionNavigation aria-label={t`Sections`}>
        {previous && (
          <Button asChild iconStart={<ArrowLeft aria-hidden />}>
            <Link
              to={bookSectionPath(campaignId, bookId, previous.chapterId, previous.sectionId)}
              aria-label={t`Previous: ${previous.title}`}
            >
              {previous.title}
            </Link>
          </Button>
        )}
        {next && (
          <Button asChild iconEnd={<ArrowRight aria-hidden />}>
            <Link
              to={bookSectionPath(campaignId, bookId, next.chapterId, next.sectionId)}
              aria-label={t`Next: ${next.title}`}
            >
              {next.title}
            </Link>
          </Button>
        )}
      </SectionNavigation>
    </SectionArticle>
  );
}
