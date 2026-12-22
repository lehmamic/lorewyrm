import type { ReactNode } from 'react';

import { ContentArea, type ContentWidth, Heading } from '@dm-tool/design-system';

import { PageActions, PageDescription, PageHeader, PageHeading } from './page.styled';

export { CardGrid, PageSection } from './page.styled';

type PageProps = {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  width?: ContentWidth;
  children?: ReactNode;
};

export function Page({ title, description, actions, width, children }: PageProps) {
  return (
    <ContentArea width={width}>
      <PageHeader>
        <PageHeading>
          <Heading level={1}>{title}</Heading>
          {description && <PageDescription>{description}</PageDescription>}
        </PageHeading>
        {actions && <PageActions>{actions}</PageActions>}
      </PageHeader>
      {children}
    </ContentArea>
  );
}
