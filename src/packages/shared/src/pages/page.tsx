import type { ReactNode } from 'react';

import { Heading } from '@dm-tool/design-system';

import { PageActions, PageDescription, PageHeader, PageHeading, PageRoot } from './page.styled';

export { CardGrid, PageSection } from './page.styled';

type PageProps = {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
};

export function Page({ title, description, actions, children }: PageProps) {
  return (
    <PageRoot>
      <PageHeader>
        <PageHeading>
          <Heading level={1}>{title}</Heading>
          {description && <PageDescription>{description}</PageDescription>}
        </PageHeading>
        {actions && <PageActions>{actions}</PageActions>}
      </PageHeader>
      {children}
    </PageRoot>
  );
}
