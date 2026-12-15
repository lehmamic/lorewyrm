import { ChevronRight, MoreHorizontal } from 'lucide-react';
import { VisuallyHidden } from 'radix-ui';
import type { AnchorHTMLAttributes, ComponentProps, HTMLAttributes, ReactNode } from 'react';

import {
  StyledBreadcrumbEllipsis,
  StyledBreadcrumbItem,
  StyledBreadcrumbLink,
  StyledBreadcrumbLinkSlot,
  StyledBreadcrumbList,
  StyledBreadcrumbPage,
  StyledBreadcrumbSeparator,
} from './breadcrumb.styled';

type BreadcrumbProps = HTMLAttributes<HTMLElement> & {
  label: string;
};

export function Breadcrumb({ label, ...props }: BreadcrumbProps) {
  return <nav aria-label={label} {...props} />;
}

export function BreadcrumbList(props: ComponentProps<'ol'>) {
  return <StyledBreadcrumbList {...props} />;
}

export function BreadcrumbItem(props: ComponentProps<'li'>) {
  return <StyledBreadcrumbItem {...props} />;
}

type BreadcrumbLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  asChild?: boolean;
};

export function BreadcrumbLink({ asChild, ...props }: BreadcrumbLinkProps) {
  if (asChild) {
    return <StyledBreadcrumbLinkSlot {...props} />;
  }

  return <StyledBreadcrumbLink {...props} />;
}

export function BreadcrumbPage(props: ComponentProps<'span'>) {
  return <StyledBreadcrumbPage aria-current="page" {...props} />;
}

export function BreadcrumbSeparator({ children }: { children?: ReactNode }) {
  return (
    <StyledBreadcrumbSeparator role="presentation" aria-hidden>
      {children ?? <ChevronRight />}
    </StyledBreadcrumbSeparator>
  );
}

export function BreadcrumbEllipsis({ label }: { label: string }) {
  return (
    <StyledBreadcrumbEllipsis>
      <MoreHorizontal aria-hidden />
      <VisuallyHidden.Root>{label}</VisuallyHidden.Root>
    </StyledBreadcrumbEllipsis>
  );
}
