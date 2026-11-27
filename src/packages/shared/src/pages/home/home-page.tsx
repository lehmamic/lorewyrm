import type { ReactNode } from 'react';
import { ThemeToggle } from '@dm-tool/design-system';
import { Actions, Header, Page, Title } from './home-page.styled';

export function HomePage({ title, logo, actions }: { title: string; logo?: ReactNode; actions?: ReactNode }) {
  return (
    <Page>
      <Header>
        {logo}
        <Title>{title}</Title>
      </Header>

      <Actions>
        {actions}
        <ThemeToggle darkLabel="Dark" lightLabel="Light" />
      </Actions>
    </Page>
  );
}
