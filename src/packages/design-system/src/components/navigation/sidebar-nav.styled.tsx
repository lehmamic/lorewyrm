import { css, styled } from 'next-yak';
import { Slot } from 'radix-ui';

import { focusRing } from '../../styles/focus';

export const StyledNavList = styled.nav`
  display: flex;
  flex-direction: column;
  gap: var(--space-px);
  min-width: 0;
`;

export const StyledNavSection = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-px);
`;

export const NavSectionLabel = styled.div`
  padding: var(--space-3-5) var(--space-2-5) var(--space-1);
  color: var(--muted);
  font-size: var(--font-size-2xs);
  font-weight: var(--font-weight-semibold);
  letter-spacing: var(--tracking-wide);
  text-transform: uppercase;
`;

const navItemStyles = css`
  display: flex;
  align-items: center;
  gap: var(--space-2-5);
  min-width: 0;
  min-height: var(--control-height-md);
  padding: var(--space-1-5) var(--space-2-5);
  border: 0;
  border-radius: var(--radius-sm);
  background: none;
  color: var(--text-2);
  font: inherit;
  font-weight: var(--font-weight-medium);
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition: var(--transition-colors);

  ${focusRing};

  &:hover {
    background: var(--hover);
    color: var(--text);
  }

  &[aria-current='page'] {
    background: linear-gradient(90deg, var(--brand-soft), transparent);
    box-shadow: inset calc(var(--border-width) * 2) 0 0 var(--brand);
    color: var(--text);
  }

  & > svg {
    flex: none;
    width: var(--icon-size-md);
    height: var(--icon-size-md);
    color: var(--muted);
  }

  &[aria-current='page'] > svg,
  &:hover > svg {
    color: var(--text);
  }
`;

export const StyledNavItem = styled.a`
  ${navItemStyles};
`;

export const StyledNavItemSlot = styled(Slot.Root)`
  ${navItemStyles};
`;

export const NavItemLabel = styled.span`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const NavItemBadge = styled.span`
  flex: none;
  padding: 0 var(--space-1-5);
  border-radius: var(--radius-full);
  background: var(--surface-3);
  color: var(--text-2);
  font-size: var(--font-size-2xs);
  font-weight: var(--font-weight-semibold);
  font-variant-numeric: tabular-nums;
  line-height: var(--line-height-normal);
`;
