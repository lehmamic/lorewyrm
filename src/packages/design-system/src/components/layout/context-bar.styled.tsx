import { css, styled } from 'next-yak';
import { Slot } from 'radix-ui';

import { focusRing } from '../../styles/focus';

export const ContextBarRoot = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  min-height: var(--layout-context-bar-height);
  padding: var(--space-1-5) var(--space-3-5) var(--space-1-5) var(--space-4);
  border-bottom: var(--border-width) solid var(--border);
  background: linear-gradient(90deg, var(--brand-soft), transparent 60%), var(--bg);
`;

export const ContextBarLabelRoot = styled.span`
  flex: none;
  color: var(--muted);
  font-size: var(--font-size-2xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--tracking-wide);
  text-transform: uppercase;
`;

export const ContextBarContentRoot = styled.div`
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  color: var(--text-2);
  font-size: var(--font-size-sm);
`;

export const ContextBarNavRoot = styled.nav`
  display: flex;
  flex: 1 1 0;
  align-items: center;
  gap: var(--space-0-5);
  min-width: calc(var(--space-12) * 2);
  padding: var(--space-1) 0;
  overflow-x: auto;
  scrollbar-width: none;
`;

const navItemStyles = css`
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-1-5);
  height: var(--control-height-sm);
  padding: 0 var(--space-2-5);
  border-radius: var(--radius-sm);
  color: var(--muted);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  text-decoration: none;
  white-space: nowrap;
  transition: var(--transition-colors);

  ${focusRing};

  &:hover {
    background: var(--hover);
    color: var(--text);
  }

  &[aria-current='page'] {
    background: var(--surface-3);
    color: var(--text);
    font-weight: var(--font-weight-semibold);
  }

  & > svg {
    flex: none;
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;

export const ContextBarNavLink = styled.a`
  ${navItemStyles};
`;

export const ContextBarNavSlot = styled(Slot.Root)`
  ${navItemStyles};
`;

export const ContextBarActionsRoot = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-2);
`;
