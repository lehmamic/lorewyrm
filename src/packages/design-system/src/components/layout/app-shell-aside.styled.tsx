import { styled } from 'next-yak';

import { viewport } from '../../styles/breakpoint';
import { focusRingInset } from '../../styles/focus';

export const AppShellAsideRoot = styled.aside<{ $width: number }>`
  position: sticky;
  top: var(--layout-shell-top-height);
  display: flex;
  flex: none;
  width: min(${({ $width }) => `${$width}px`}, 100vw);
  height: calc(100dvh - var(--layout-shell-top-height));
  min-width: 0;
  max-width: calc(100% - var(--layout-main-min-width));
  border-left: var(--border-width) solid var(--border);
  background: var(--surface);

  @media ${viewport.belowLaptop} {
    position: fixed;
    right: 0;
    max-width: none;
    z-index: var(--z-sticky);
    box-shadow: var(--shadow-lg);
  }
`;

export const AppShellAsideContent = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
`;

export const AppShellAsideHandle = styled.div`
  position: absolute;
  inset-block: 0;
  left: calc(var(--space-1) * -1);
  z-index: var(--z-raised);
  width: var(--space-2);
  cursor: col-resize;
  touch-action: none;
  transition: var(--transition-colors);

  &:hover,
  &[data-dragging] {
    background: var(--accent-soft);
  }

  ${focusRingInset};
`;
