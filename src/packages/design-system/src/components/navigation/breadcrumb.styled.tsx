import { css, styled } from 'next-yak';
import { Slot } from 'radix-ui';

import { focusRing } from '../../styles/focus';

export const StyledBreadcrumbList = styled.ol`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1-5);
  margin: 0;
  padding: 0;
  list-style: none;
  color: var(--muted);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
`;

export const StyledBreadcrumbItem = styled.li`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1-5);
  min-width: 0;
`;

const linkStyles = css`
  max-width: 24ch;
  overflow: hidden;
  border-radius: var(--radius-xs);
  color: var(--muted);
  text-decoration: none;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: var(--transition-colors);

  ${focusRing};

  &:hover {
    color: var(--text);
  }
`;

export const StyledBreadcrumbLink = styled.a`
  ${linkStyles};
`;

export const StyledBreadcrumbLinkSlot = styled(Slot.Root)`
  ${linkStyles};
`;

export const StyledBreadcrumbPage = styled.span`
  max-width: 32ch;
  overflow: hidden;
  color: var(--text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const StyledBreadcrumbSeparator = styled.li`
  display: inline-flex;
  align-items: center;
  color: var(--border-strong);

  & > svg {
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
  }
`;

export const StyledBreadcrumbEllipsis = styled.span`
  display: inline-flex;
  align-items: center;

  & > svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;
