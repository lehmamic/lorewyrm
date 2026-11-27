import type { ReactNode } from 'react';
import { ThemeToggle } from '@dm-tool/design-system';
import { Actions, Page, Title } from './home-page.styled';

export function HomePage({ title, actions }: { title: string; actions?: ReactNode }) {
  return (
    <Page>
      <Title>{title}</Title>

      <Actions>
        {actions}
        <ThemeToggle darkLabel="Dark" lightLabel="Light" />
      </Actions>
    </Page>
  );
}
