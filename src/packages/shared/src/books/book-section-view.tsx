import { useLingui } from '@lingui/react/macro';
import { ArrowLeft, ArrowRight, BookLock } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { Link } from 'react-router';

import { Badge, Button, EmptyState, Heading } from '@lorewyrm/design-system';

import { useIsAdministrator } from '../account/use-is-administrator';
import { systemIdOf, systemSearch } from '../compendium/use-selected-system';
import { useLocale } from '../i18n/locale-provider';
import { useImageUrl } from '../images/image-url-context';
import { MarkdownText } from '../markdown/markdown-text';
import { useMeasures } from '../measures/use-measures';
import { bookSectionPath, booksPath } from '../routing/app-path';
import type { bookSectionViewQuery } from './__generated__/bookSectionViewQuery.graphql';
import { transformBookUrl } from './book-link';
import { useBookPosition } from './book-position';
import {
  SectionArticle,
  SectionHeader,
  SectionLayout,
  SectionMeta,
  SectionNavigation,
  SectionText,
} from './book-section-view.styled';
import { SectionContents } from './section-contents';
import { headingElements, jumpToHeading, readHeadings, type SectionHeading } from './section-headings';

export type BookSectionViewProps = {
  campaignId: string | null;
  bookId: string;
  chapterId: string;
  sectionId: string;
  moveFocus: boolean;
  linkSearch?: string;
};

export function BookSectionView({
  campaignId,
  bookId,
  chapterId,
  sectionId,
  moveFocus,
  linkSearch,
}: BookSectionViewProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const measures = useMeasures();
  const imageUrl = useImageUrl();
  const isAdministrator = useIsAdministrator();
  const { savePosition } = useBookPosition(campaignId, bookId);
  const title = useRef<HTMLHeadingElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const [headings, setHeadings] = useState<readonly SectionHeading[]>([]);
  const readText = useCallback((node: HTMLDivElement | null) => {
    text.current = node;
    setHeadings(node ? readHeadings(node) : []);
  }, []);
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
  const shownText = useMemo(() => (section ? measures.text(section.text, section.language) : ''), [measures, section]);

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
          isAdministrator && campaignId === null
            ? t`It does not exist, or its book is no longer imported.`
            : campaignId === null
              ? t`It does not exist, or its book can only be read in a campaign that unlocks it.`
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
    linkSearch,
    images: section.images,
    imageUrl,
  };
  const { previous, next, page } = section;

  return (
    <SectionLayout>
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
        <SectionText key={`${section.language}-${measures.system}`} ref={readText}>
          <MarkdownText urlTransform={(url) => transformBookUrl(url, context)}>{shownText}</MarkdownText>
        </SectionText>
        <SectionNavigation aria-label={t`Sections`}>
          {previous && (
            <Button asChild iconStart={<ArrowLeft aria-hidden />}>
              <Link
                to={bookSectionPath(campaignId, bookId, previous.chapterId, previous.sectionId, linkSearch)}
                aria-label={t`Previous: ${previous.title}`}
              >
                {previous.title}
              </Link>
            </Button>
          )}
          {next && (
            <Button asChild iconEnd={<ArrowRight aria-hidden />}>
              <Link
                to={bookSectionPath(campaignId, bookId, next.chapterId, next.sectionId, linkSearch)}
                aria-label={t`Next: ${next.title}`}
              >
                {next.title}
              </Link>
            </Button>
          )}
        </SectionNavigation>
      </SectionArticle>
      <SectionContents
        headings={headings}
        onSelect={({ index }) => {
          const heading = text.current && headingElements(text.current)[index];
          if (heading) {
            jumpToHeading(heading);
          }
        }}
      />
    </SectionLayout>
  );
}
