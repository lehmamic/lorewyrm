import { styled } from 'next-yak';

import { viewport } from '../../styles/breakpoint';
import { focusRingInset } from '../../styles/focus';

export const AppShellAsideRoot = styled.aside<{ $width: number; $minWidth: number }>`
  --shell-aside-width: ${({ $width }) => `${$width}px`};

  position: sticky;
  top: var(--layout-shell-top-height);
  display: flex;
  flex: 0 1 auto;
  width: min(var(--shell-aside-width), 100vw);
  height: calc(100dvh - var(--layout-shell-top-height));
  min-width: ${({ $minWidth }) => `${$minWidth}px`};
  max-width: calc(100% - var(--layout-main-min-width) - var(--layout-tool-rail-inset));
  border-left: var(--border-width) solid var(--border);
  background: var(--surface);

  @media ${viewport.belowLaptop} {
    position: fixed;
    right: var(--layout-tool-rail-inset);
    min-width: 0;
    max-width: calc(100vw - var(--layout-tool-rail-inset));
    z-index: var(--z-sticky);
    box-shadow: var(--shadow-lg);

    &[data-shell-aside='tool'] {
      z-index: calc(var(--z-sticky) + 1);
    }
  }

  @media ${viewport.fromLaptop} and ${viewport.belowLarge} {
    [data-shell-body]:has(> [data-shell-aside='host']) > &[data-shell-aside='tool'] {
      --shell-overlay-width: min(var(--shell-aside-width), var(--layout-main-min-width));

      z-index: var(--z-sticky);
      flex: none;
      width: var(--shell-overlay-width);
      max-width: none;
      margin-left: calc(-1 * var(--shell-overlay-width));
      box-shadow: var(--shadow-lg);
    }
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
