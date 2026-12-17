import type { ReactNode } from 'react';

import {
  DocumentLayoutGrid,
  DocumentLayoutRoot,
  StyledDocumentAside,
  StyledDocumentMain,
} from './document-layout.styled';

export type DocumentLayoutProps = {
  children: ReactNode;
  className?: string;
};

export function DocumentLayout({ children, className }: DocumentLayoutProps) {
  return (
    <DocumentLayoutRoot className={className}>
      <DocumentLayoutGrid>{children}</DocumentLayoutGrid>
    </DocumentLayoutRoot>
  );
}

export type DocumentMainProps = {
  children: ReactNode;
};

export function DocumentMain({ children }: DocumentMainProps) {
  return <StyledDocumentMain>{children}</StyledDocumentMain>;
}

export type DocumentAsideProps = {
  label: string;
  children: ReactNode;
};

export function DocumentAside({ label, children }: DocumentAsideProps) {
  return <StyledDocumentAside aria-label={label}>{children}</StyledDocumentAside>;
}
