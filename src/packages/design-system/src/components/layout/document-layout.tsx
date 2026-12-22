import type { ReactNode } from 'react';

import {
  DocumentAsidePanel,
  DocumentLayoutGrid,
  DocumentLayoutRoot,
  StyledDocumentAside,
  StyledDocumentFooter,
  StyledDocumentMain,
} from './document-layout.styled';

export type DocumentLayoutProps = {
  isReading?: boolean;
  children: ReactNode;
  className?: string;
};

export function DocumentLayout({ isReading = false, children, className }: DocumentLayoutProps) {
  return (
    <DocumentLayoutRoot className={className}>
      <DocumentLayoutGrid data-reading={isReading ? '' : undefined}>{children}</DocumentLayoutGrid>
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
  isSticky?: boolean;
  children: ReactNode;
};

export function DocumentAside({ label, isSticky = true, children }: DocumentAsideProps) {
  return (
    <StyledDocumentAside aria-label={label}>
      <DocumentAsidePanel data-static={isSticky ? undefined : ''}>{children}</DocumentAsidePanel>
    </StyledDocumentAside>
  );
}

export type DocumentFooterProps = {
  children: ReactNode;
};

export function DocumentFooter({ children }: DocumentFooterProps) {
  return <StyledDocumentFooter>{children}</StyledDocumentFooter>;
}
