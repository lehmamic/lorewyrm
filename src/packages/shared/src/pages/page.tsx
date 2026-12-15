import type { ReactNode } from 'react';

import { Heading } from '@dm-tool/design-system';

import { PageDescription, PageHeader, PageRoot } from './page.styled';

type PageProps = {
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
};

export function Page({ title, description, children }: PageProps) {
  return (
    <PageRoot>
      <PageHeader>
        <Heading level={1}>{title}</Heading>
        {description && <PageDescription>{description}</PageDescription>}
      </PageHeader>
      {children}
    </PageRoot>
  );
}
