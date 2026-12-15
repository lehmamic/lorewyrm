import { styled } from 'next-yak';
import { AlertDialog } from 'radix-ui';

import { descriptionStyles, overlayStyles, panelStyles, titleStyles } from './dialog.styled';

export const AlertDialogOverlay = styled(AlertDialog.Overlay)`
  ${overlayStyles};
  place-items: center;
  padding-top: var(--space-8);
`;

export const AlertDialogPanel = styled(AlertDialog.Content)`
  ${panelStyles};
  gap: var(--space-4);
  width: 100%;
  max-width: var(--dialog-width-sm);
  padding: var(--space-5);
`;

export const AlertDialogHeader = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1-5);
`;

export const AlertDialogTitle = styled(AlertDialog.Title)`
  ${titleStyles};
  padding-right: 0;
`;

export const AlertDialogDescription = styled(AlertDialog.Description)`
  ${descriptionStyles};
`;

export const AlertDialogFooter = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--space-2);
`;
