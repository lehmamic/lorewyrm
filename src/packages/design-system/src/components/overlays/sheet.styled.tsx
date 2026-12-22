import { css, keyframes, styled } from 'next-yak';
import { Dialog } from 'radix-ui';

import { fadeIn, fadeOut, slideInRight, slideOutRight } from '../../styles/motion';
import { SheetSide } from './sheet-side';

const slideInLeft = keyframes`
  from {
    transform: translateX(-100%);
  }
  to {
    transform: none;
  }
`;

const slideOutLeft = keyframes`
  from {
    transform: none;
  }
  to {
    transform: translateX(-100%);
  }
`;

const slideInBottom = keyframes`
  from {
    transform: translateY(100%);
  }
  to {
    transform: none;
  }
`;

const slideOutBottom = keyframes`
  from {
    transform: none;
  }
  to {
    transform: translateY(100%);
  }
`;

export const SheetOverlay = styled(Dialog.Overlay)`
  position: fixed;
  inset: 0;
  z-index: var(--z-overlay);
  background: var(--scrim);

  &[data-state='open'] {
    animation: ${fadeIn} var(--duration-base) var(--ease-out);
  }

  &[data-state='closed'] {
    animation: ${fadeOut} var(--duration-base) var(--ease-in);
  }
`;

export const SheetPanel = styled(Dialog.Content)<{ $side: SheetSide }>`
  position: fixed;
  top: 0;
  bottom: 0;
  z-index: var(--z-modal);
  display: flex;
  flex-direction: column;
  width: min(var(--sheet-width), 100vw);
  padding-top: env(safe-area-inset-top);
  padding-bottom: env(safe-area-inset-bottom);
  background: var(--surface);
  box-shadow: var(--shadow-lg);
  color: var(--text);
  outline: none;
  overscroll-behavior: contain;

  ${({ $side }) =>
    $side === SheetSide.Right &&
    css`
      right: 0;
      border-left: var(--border-width) solid var(--border);

      &[data-state='open'] {
        animation: ${slideInRight} var(--duration-slow) var(--ease-out);
      }

      &[data-state='closed'] {
        animation: ${slideOutRight} var(--duration-base) var(--ease-in);
      }
    `}

  ${({ $side }) =>
    $side === SheetSide.Left &&
    css`
      left: 0;
      border-right: var(--border-width) solid var(--border);

      &[data-state='open'] {
        animation: ${slideInLeft} var(--duration-slow) var(--ease-out);
      }

      &[data-state='closed'] {
        animation: ${slideOutLeft} var(--duration-base) var(--ease-in);
      }
    `}

  ${({ $side }) =>
    $side === SheetSide.Bottom &&
    css`
      top: auto;
      right: 0;
      left: 0;
      width: 100%;
      height: 85dvh;
      padding-top: 0;
      border-top: var(--border-width) solid var(--border);
      border-radius: var(--radius-xl) var(--radius-xl) 0 0;
      overflow: hidden;

      &[data-state='open'] {
        animation: ${slideInBottom} var(--duration-slow) var(--ease-out);
      }

      &[data-state='closed'] {
        animation: ${slideOutBottom} var(--duration-base) var(--ease-in);
      }
    `}
`;

export const SheetHeader = styled.div`
  position: sticky;
  top: 0;
  z-index: var(--z-raised);
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--space-12);
  padding: var(--space-2-5) var(--space-3) var(--space-2-5) var(--space-5);
  border-bottom: var(--border-width) solid var(--border);
  background: var(--surface);
`;

export const SheetHeading = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-0-5);
  min-width: 0;
`;

export const SheetTitle = styled(Dialog.Title)`
  margin: 0;
  overflow: hidden;
  font-family: var(--font-heading);
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--tracking-tight);
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const SheetDescription = styled(Dialog.Description)`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-xs);
`;

export const SheetActions = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-1);
`;

export const SheetBody = styled.div`
  flex: 1 1 auto;
  min-height: 0;
  padding: var(--space-4) var(--space-5) var(--space-8);
  overflow-y: auto;
  overscroll-behavior: contain;
`;

export const SheetFooter = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-5);
  border-top: var(--border-width) solid var(--border);
  background: var(--surface-2);
`;
