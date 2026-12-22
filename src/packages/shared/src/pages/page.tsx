import type { ReactNode, Ref } from 'react';

import { ContentArea, type ContentWidth, Heading } from '@lorewyrm/design-system';

import { PageActions, PageDescription, PageHeader, PageHeading } from './page.styled';

export { CardGrid, PageSection } from './page.styled';

type PageProps = {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  width?: ContentWidth;
  headingRef?: Ref<HTMLHeadingElement>;
  children?: ReactNode;
};

export function Page({ title, description, actions, width, headingRef, children }: PageProps) {
  return (
    <ContentArea width={width}>
      <PageHeader>
        <PageHeading>
          <Heading level={1} ref={headingRef} tabIndex={headingRef ? -1 : undefined}>
            {title}
          </Heading>
          {description && <PageDescription>{description}</PageDescription>}
        </PageHeading>
        {actions && <PageActions>{actions}</PageActions>}
      </PageHeader>
      {children}
    </ContentArea>
  );
}
