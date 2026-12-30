import { useLingui } from '@lingui/react/macro';
import { ArrowLeft, ArrowRight, BookLock } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';
import { NavigationType, useNavigationType } from 'react-router';

import { Badge, Button, EmptyState, Heading } from '@lorewyrm/design-system';
import { headingSlugs } from '@lorewyrm/markdown-headings';

import { useIsAdministrator } from '../account/use-is-administrator';
import { useLocale } from '../i18n/locale-provider';
import { useImageUrl } from '../images/image-url-context';
import { LinkedEntriesContext, useLinkedEntries } from '../links/linked-entries';
import { MarkdownText } from '../markdown/markdown-text';
import { useMeasures } from '../measures/use-measures';
import { LinkedRollTables } from '../roll-tables/linked-roll-tables';
import { holdToolFocus } from '../side-tools/side-tool-elements';
import type { bookSectionViewQuery } from './__generated__/bookSectionViewQuery.graphql';
import { BookLink } from './book-link';
import { type BookPosition, useBookPositions } from './book-position';
import {
  SectionArticle,
  SectionHeader,
  SectionLayout,
  SectionMeta,
  SectionNavigation,
  SectionText,
} from './book-section-view.styled';
import { BookOfTextContext, BookTextLink } from './book-text-link';
import { transformBookUrl } from './book-url';
import { panelHeadings } from './panel-headings';
import { SectionContents } from './section-contents';
import { headingElements, jumpToHeading, readHeadings, type SectionHeading } from './section-headings';

export type BookSectionViewProps = {
  campaignId: string | null;
  bookId: string;
  chapterId: string;
  sectionId: string;
  heading?: string;
  back: ReactNode;
  moveFocus?: boolean;
  linkSearch?: string;
  isInPanel?: boolean;
};

const pageComponents = { a: BookTextLink };
const panelComponents = { ...pageComponents, ...panelHeadings };

export function BookSectionView({
  campaignId,
  bookId,
  chapterId,
  sectionId,
  heading,
  back,
  moveFocus = false,
  linkSearch,
  isInPanel = false,
}: BookSectionViewProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const measures = useMeasures();
  const imageUrl = useImageUrl();
  const isAdministrator = useIsAdministrator();
  const navigationType = useNavigationType();
  const { savePosition } = useBookPositions(campaignId);
  const title = useRef<HTMLHeadingElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const savedPosition = useRef<string | null>(null);
  const shownSpot = useRef<{ place: string; heading: string | undefined } | null>(null);
  const linked = useLinkedEntries();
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
  const rawText = section?.text;
  const headingElement = useCallback(
    (slug: string) => {
      const index = headingSlugs(rawText ?? '').indexOf(slug);
      return text.current ? headingElements(text.current)[index] : undefined;
    },
    [rawText],
  );
  const jumpTo = useCallback(
    (target: HTMLElement, options?: Parameters<typeof jumpToHeading>[1]) => {
      if (isInPanel) {
        holdToolFocus(target);
      }
      jumpToHeading(target, options);
    },
    [isInPanel],
  );
  // Why: a click on the link of the shown heading leaves the URL as it is, so no effect runs.
  const onFollow = useCallback(
    (next: BookPosition) => {
      if (next.chapterId === chapterId && next.sectionId === sectionId && next.heading && next.heading === heading) {
        const target = headingElement(next.heading);
        if (target) {
          jumpTo(target);
        }
      }
    },
    [chapterId, sectionId, heading, headingElement, jumpTo],
  );
  const linkProps = useMemo(() => ({ campaignId, bookId, linkSearch }), [campaignId, bookId, linkSearch]);
  const book = useMemo(() => ({ ...linkProps, onFollow }), [linkProps, onFollow]);
  const shownText = useMemo(() => (section ? measures.text(section.text, section.language) : ''), [measures, section]);

  useEffect(() => {
    if (!exists) {
      return;
    }

    // Why: a kept view runs this again when it is shown, and the reader may be further on by then.
    const place = `${bookId}/${chapterId}/${sectionId}`;
    if (savedPosition.current !== place) {
      savedPosition.current = place;
      savePosition(bookId, { chapterId, sectionId });
    }

    const last = shownSpot.current;
    const isWithin = last?.place === place;
    const isNew = !isWithin || last.heading !== heading;
    shownSpot.current = { place, heading };
    const target = heading ? headingElement(heading) : undefined;

    // Why: on Back within a section the browser restores the place of the page, but not that of the panel.
    if (!isNew || (isWithin && !isInPanel && navigationType === NavigationType.Pop)) {
      return;
    }

    if (target) {
      jumpTo(target, { isInstant: !isWithin });
    } else if (isWithin && isInPanel && title.current) {
      jumpTo(title.current);
    } else if (!isWithin && moveFocus) {
      document.documentElement.scrollTop = 0;
      title.current?.focus({ preventScroll: true });
    }
  }, [
    exists,
    bookId,
    chapterId,
    sectionId,
    heading,
    headingElement,
    jumpTo,
    savePosition,
    moveFocus,
    isInPanel,
    navigationType,
  ]);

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
        action={back}
      />
    );
  }

  const { images, previous, next, page } = section;

  return (
    <SectionLayout>
      <SectionArticle>
        <SectionHeader>
          <SectionMeta>
            {section.chapterTitle}
            {page && ` \u00b7 ${t`page ${page}`}`}
            {section.language !== locale && <Badge>{t`Not translated`}</Badge>}
          </SectionMeta>
          <Heading level={isInPanel ? 3 : 1} ref={title} tabIndex={-1}>
            {section.title}
          </Heading>
        </SectionHeader>
        <SectionText
          key={`${section.language}-${measures.system}`}
          ref={readText}
          data-in-panel={isInPanel ? '' : undefined}
        >
          <BookOfTextContext value={book}>
            <LinkedEntriesContext value={linked.report}>
              <MarkdownText
                language={section.language}
                components={isInPanel ? panelComponents : pageComponents}
                urlTransform={(url) => transformBookUrl(url, { images, imageUrl })}
              >
                {shownText}
              </MarkdownText>
            </LinkedEntriesContext>
          </BookOfTextContext>
        </SectionText>
        <LinkedRollTables
          key={`${bookId}/${chapterId}/${sectionId}`}
          entryIds={linked.entryIds}
          campaignId={campaignId}
        />
        <SectionNavigation aria-label={t`Sections`}>
          {previous && (
            <Button asChild iconStart={<ArrowLeft aria-hidden />}>
              <BookLink {...linkProps} position={previous} aria-label={t`Previous: ${previous.title}`}>
                {previous.title}
              </BookLink>
            </Button>
          )}
          {next && (
            <Button asChild iconEnd={<ArrowRight aria-hidden />}>
              <BookLink {...linkProps} position={next} aria-label={t`Next: ${next.title}`}>
                {next.title}
              </BookLink>
            </Button>
          )}
        </SectionNavigation>
      </SectionArticle>
      {!isInPanel && (
        <SectionContents
          headings={headings}
          onSelect={({ index }) => {
            const heading = text.current && headingElements(text.current)[index];
            if (heading) {
              jumpToHeading(heading);
            }
          }}
        />
      )}
    </SectionLayout>
  );
}
