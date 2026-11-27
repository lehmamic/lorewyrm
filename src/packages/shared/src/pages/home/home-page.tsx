import type { ReactNode } from 'react';
import { ThemeToggle, VisuallyHidden } from '@dm-tool/design-system';
import { Actions, Page, Title } from './home-page.styled';

export function HomePage({ title, logo, actions }: { title: string; logo?: ReactNode; actions?: ReactNode }) {
  return (
    <Page>
      <Title>
        {logo}
        {logo ? <VisuallyHidden>{title}</VisuallyHidden> : title}
      </Title>

      <Actions>
        {actions}
        <ThemeToggle darkLabel="Dark" lightLabel="Light" />
      </Actions>
    </Page>
  );
}
