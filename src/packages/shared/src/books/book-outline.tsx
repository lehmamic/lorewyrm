import { useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  NavItem,
  NavList,
} from '@lorewyrm/design-system';

import type { bookOutline_book$key } from './__generated__/bookOutline_book.graphql';
import { BookLink } from './book-link';
import type { BookPosition } from './book-position';

export type BookOutlineProps = {
  book: bookOutline_book$key;
  campaignId: string | null;
  position: BookPosition;
  linkSearch?: string;
};

export function BookOutline({ book: bookKey, campaignId, position, linkSearch }: BookOutlineProps) {
  const { t } = useLingui();
  const book = useFragment(
    graphql`
      fragment bookOutline_book on ReadableBook {
        bookId
        chapters {
          chapterId
          title
          sections {
            sectionId
            title
          }
        }
      }
    `,
    bookKey,
  );

  return (
    <NavList label={t`Contents`}>
      <Accordion key={position.chapterId} type="multiple" defaultValue={[position.chapterId]}>
        {book.chapters.map((chapter) => (
          <AccordionItem key={chapter.chapterId} value={chapter.chapterId}>
            <AccordionTrigger>{chapter.title}</AccordionTrigger>
            <AccordionContent>
              {chapter.sections.map((section) => (
                <NavItem key={section.sectionId} asChild>
                  <BookLink
                    campaignId={campaignId}
                    bookId={book.bookId}
                    position={{ chapterId: chapter.chapterId, sectionId: section.sectionId }}
                    linkSearch={linkSearch}
                    aria-current={
                      chapter.chapterId === position.chapterId && section.sectionId === position.sectionId
                        ? 'page'
                        : undefined
                    }
                  >
                    {section.title}
                  </BookLink>
                </NavItem>
              ))}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </NavList>
  );
}
