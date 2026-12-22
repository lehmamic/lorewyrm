import { useLingui } from '@lingui/react/macro';
import { graphql, useFragment } from 'react-relay';
import { NavLink } from 'react-router';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  NavItem,
  NavList,
} from '@lorewyrm/design-system';

import { bookSectionPath } from '../routing/app-path';
import type { bookOutline_book$key } from './__generated__/bookOutline_book.graphql';

export type BookOutlineProps = {
  book: bookOutline_book$key;
  campaignId: string | null;
  chapterId: string;
  linkSearch?: string;
};

export function BookOutline({ book: bookKey, campaignId, chapterId, linkSearch }: BookOutlineProps) {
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
      <Accordion key={chapterId} type="multiple" defaultValue={[chapterId]}>
        {book.chapters.map((chapter) => (
          <AccordionItem key={chapter.chapterId} value={chapter.chapterId}>
            <AccordionTrigger>{chapter.title}</AccordionTrigger>
            <AccordionContent>
              {chapter.sections.map((section) => (
                <NavItem key={section.sectionId} asChild>
                  <NavLink
                    to={bookSectionPath(campaignId, book.bookId, chapter.chapterId, section.sectionId, linkSearch)}
                  >
                    {section.title}
                  </NavLink>
                </NavItem>
              ))}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </NavList>
  );
}
