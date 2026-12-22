import { css, styled } from 'next-yak';
import { Slot } from 'radix-ui';

import { viewport } from '../../styles/breakpoint';
import { focusRing } from '../../styles/focus';
import { scrollStrip } from '../../styles/scroll-strip';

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

export const ContextBarSubRoot = styled.div`
  display: flex;
  align-items: center;
  min-width: 0;
  height: var(--layout-context-sub-bar-height);
  padding: 0 var(--space-3-5) 0 var(--space-1-5);
  border-bottom: var(--border-width) solid var(--border);
  background: var(--surface);

  @media ${viewport.belowLaptop} {
    height: auto;
    padding: 0 var(--space-3-5);
  }
`;

export const ContextBarLabelRoot = styled.span`
  flex: none;
  color: var(--muted);
  font-size: var(--font-size-2xs);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--tracking-wide);
  text-transform: uppercase;

  @media ${viewport.belowLaptop} {
    display: none;
  }
`;

export const ContextBarContentRoot = styled.div`
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--space-3);
  min-width: 0;
  color: var(--text-2);
  font-size: var(--font-size-sm);

  @media ${viewport.belowLaptop} {
    flex-wrap: wrap;
    row-gap: 0;
  }
`;

export const ContextBarNavRoot = styled.nav`
  display: flex;
  flex: 1 1 0;
  align-items: center;
  gap: var(--space-0-5);
  min-width: calc(var(--space-12) * 2);
  padding: var(--space-1) 0;
  ${scrollStrip};

  @media ${viewport.belowLaptop} {
    flex-basis: 100%;
  }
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

  &[aria-current='page'],
  &[aria-current='true'] {
    background: var(--surface-3);
    color: var(--text);
    font-weight: var(--font-weight-semibold);
  }

  @media ${viewport.belowLaptop} {
    height: var(--control-height-lg);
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
