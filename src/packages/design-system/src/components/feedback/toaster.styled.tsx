import { styled } from 'next-yak';
import { Toast } from 'radix-ui';

import { fadeOut, slideInUp } from '../../styles/motion';
import { toneColor } from '../../styles/tone';
import type { Tone } from '../core/tone';

export const ToastViewport = styled(Toast.Viewport)`
  position: fixed;
  bottom: calc(var(--space-6) + env(safe-area-inset-bottom));
  left: 50%;
  z-index: var(--z-toast);
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  width: min(var(--toast-width), calc(100vw - var(--space-8)));
  max-height: 100vh;
  margin: 0;
  padding: 0;
  list-style: none;
  outline: none;
  transform: translateX(-50%);
`;

export const ToastRoot = styled(Toast.Root)`
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-2-5) var(--space-2-5) var(--space-2-5) var(--space-4);
  border: var(--border-width) solid var(--border-strong);
  border-radius: var(--radius-lg);
  background: var(--surface-3);
  box-shadow: var(--shadow-md);
  color: var(--text);
  font-weight: var(--font-weight-medium);
  touch-action: none;

  &[data-state='open'] {
    animation: ${slideInUp} var(--duration-base) var(--ease-out);
  }

  &[data-state='closed'] {
    animation: ${fadeOut} var(--duration-fast) var(--ease-in);
  }

  &[data-swipe='move'] {
    transform: translateY(var(--radix-toast-swipe-move-y));
  }

  &[data-swipe='cancel'] {
    transform: none;
    transition: transform var(--duration-base) var(--ease-out);
  }

  &[data-swipe='end'] {
    transform: translateY(var(--radix-toast-swipe-end-y));
    animation: ${fadeOut} var(--duration-fast) var(--ease-in);
  }
`;

export const ToastIcon = styled.span<{ $tone: Tone }>`
  display: inline-flex;
  flex: none;
  color: ${({ $tone }) => toneColor($tone)};

  & > svg {
    width: var(--icon-size-md);
    height: var(--icon-size-md);
  }
`;

export const ToastBody = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-0-5);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const ToastTitle = styled(Toast.Title)`
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
`;

export const ToastDescription = styled(Toast.Description)`
  color: var(--text-2);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-regular);
`;

export const ToastActions = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-1);

  @media (pointer: coarse) {
    & > button {
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;
