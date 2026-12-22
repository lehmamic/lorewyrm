import { styled } from 'next-yak';

import { viewport } from '../../styles/breakpoint';
import { focusRingInset } from '../../styles/focus';

export const ToolRailRoot = styled.nav`
  position: sticky;
  top: var(--layout-shell-top-height);
  z-index: var(--z-sticky);
  display: flex;
  flex: none;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  width: var(--layout-tool-rail-width);
  height: calc(100dvh - var(--layout-shell-top-height));
  padding: var(--space-2) 0;
  border-left: var(--border-width) solid var(--border);
  background: var(--surface);

  @media ${viewport.phone} {
    display: none;
  }
`;

export const ToolRailButtonRoot = styled.button`
  display: grid;
  flex: none;
  place-items: center;
  width: calc(var(--layout-tool-rail-width) - var(--space-1));
  height: calc(var(--layout-tool-rail-width) - var(--space-1));
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  transition: var(--transition-colors);

  ${focusRingInset};

  &:hover {
    background: var(--hover);
    color: var(--text);
  }

  &[data-active] {
    background: var(--accent-soft);
    box-shadow: inset calc(var(--border-width) * -2) 0 0 var(--accent);
    color: var(--text);
  }

  & > svg {
    width: var(--icon-size-lg);
    height: var(--icon-size-lg);
  }
`;
