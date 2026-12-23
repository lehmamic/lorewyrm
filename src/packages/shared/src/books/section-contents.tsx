import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';

import { Heading, HeadingSize } from '@lorewyrm/design-system';

import { ContentsButton, ContentsList, ContentsRoot } from './section-contents.styled';
import type { SectionHeading } from './section-headings';

export type SectionContentsProps = {
  headings: readonly SectionHeading[];
  onSelect: (heading: SectionHeading) => void;
};

export function SectionContents({ headings, onSelect }: SectionContentsProps) {
  const { t } = useLingui();
  const titleId = useId();

  if (headings.length < 2) {
    return null;
  }

  return (
    <ContentsRoot aria-labelledby={titleId}>
      <Heading level={2} size={HeadingSize.Small} id={titleId}>
        {t`On this page`}
      </Heading>
      <ContentsList>
        {headings.map((heading) => (
          <li key={heading.index}>
            <ContentsButton
              type="button"
              data-nested={heading.isNested ? '' : undefined}
              onClick={() => onSelect(heading)}
            >
              {heading.text}
            </ContentsButton>
          </li>
        ))}
      </ContentsList>
    </ContentsRoot>
  );
}
