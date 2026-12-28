import { css, styled } from 'next-yak';
import { Dialog } from 'radix-ui';

import { dialogIn, fadeIn, fadeOut, popOut } from '../../styles/motion';
import { DialogSize } from './dialog-size';

export const overlayStyles = css`
  position: fixed;
  inset: 0;
  z-index: var(--z-overlay);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  place-items: start center;
  padding: 10vh var(--space-4) var(--space-8);
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--scrim);
  backdrop-filter: blur(var(--blur-overlay));

  &[data-state='open'] {
    animation: ${fadeIn} var(--duration-base) var(--ease-out);
  }

  &[data-state='closed'] {
    animation: ${fadeOut} var(--duration-fast) var(--ease-in);
  }
`;

export const panelStyles = css`
  position: relative;
  z-index: var(--z-modal);
  display: flex;
  flex-direction: column;
  max-height: calc(100dvh - 10vh - var(--space-8));
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
  box-shadow: var(--shadow-lg);
  color: var(--text);
  outline: none;

  &[data-state='open'] {
    animation: ${dialogIn} var(--duration-base) var(--ease-out);
  }

  &[data-state='closed'] {
    animation: ${popOut} var(--duration-fast) var(--ease-in);
  }
`;

const panelWidth = css<{ $size: DialogSize }>`
  width: 100%;
  max-width: var(--dialog-width-md);

  ${({ $size }) =>
    $size === DialogSize.Small &&
    css`
      max-width: var(--dialog-width-sm);
    `}

  ${({ $size }) =>
    $size === DialogSize.Large &&
    css`
      max-width: var(--dialog-width-lg);
    `}
`;

export const titleStyles = css`
  margin: 0;
  padding-right: var(--space-8);
  color: var(--text);
  font-family: var(--font-heading);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
  line-height: var(--line-height-snug);
  letter-spacing: var(--tracking-tight);
  text-wrap: balance;
`;

export const descriptionStyles = css`
  margin: 0;
  color: var(--text-2);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-normal);
  text-wrap: pretty;
`;

export const DialogOverlay = styled(Dialog.Overlay)`
  ${overlayStyles};
`;

export const DialogPanel = styled(Dialog.Content)<{ $size: DialogSize }>`
  ${panelStyles};
  ${panelWidth};
`;

export const DialogCloseSlot = styled.div`
  position: absolute;
  top: var(--space-3);
  right: var(--space-3);

  @media (pointer: coarse) {
    top: var(--space-1);
    right: var(--space-1);

    & > button {
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const DialogHeader = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1-5);
  padding: var(--space-5) var(--space-5) 0;
`;

export const DialogTitle = styled(Dialog.Title)`
  ${titleStyles};
`;

export const DialogDescription = styled(Dialog.Description)`
  ${descriptionStyles};
`;

export const DialogBody = styled.div`
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: var(--space-3);
  min-height: 0;
  padding: var(--space-4) var(--space-5);
  overflow-y: auto;
  overscroll-behavior: contain;
`;

export const DialogFooter = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-5) var(--space-4);
  border-top: var(--border-width) solid var(--border);
  border-bottom-left-radius: inherit;
  border-bottom-right-radius: inherit;
  background: var(--surface-2);
`;
