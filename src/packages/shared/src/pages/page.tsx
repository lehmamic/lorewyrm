import type { ReactNode, Ref } from 'react';

import { ContentArea, type ContentWidth, Heading } from '@lorewyrm/design-system';

import { PageActions, PageDescription, PageHeader, PageHeading } from './page.styled';

export { CardGrid, PageSection } from './page.styled';

type TitledHead = {
  title: ReactNode;
  actions?: ReactNode;
  status?: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
};

type UntitledHead = { title?: never; actions?: never; status?: never; headingRef?: never };

type PageProps = (TitledHead | UntitledHead) & {
  description?: ReactNode;
  width?: ContentWidth;
  children?: ReactNode;
};

export function Page({ title, description, actions, status, width, headingRef, children }: PageProps) {
  const link = description && <PageDescription>{description}</PageDescription>;

  return (
    <ContentArea width={width}>
      {title === undefined ? (
        link
      ) : (
        <PageHeader>
          <PageHeading>
            <Heading level={1} ref={headingRef} tabIndex={headingRef ? -1 : undefined}>
              {title}
            </Heading>
            {link}
            {status}
          </PageHeading>
          {actions && <PageActions>{actions}</PageActions>}
        </PageHeader>
      )}
      {children}
    </ContentArea>
  );
}
