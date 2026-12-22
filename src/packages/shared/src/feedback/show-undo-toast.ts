import type { ReactNode } from 'react';

import { dismissToast, toast } from '@lorewyrm/design-system';

export const undoToastDuration = 10_000;

export type UndoToastOptions = {
  title: ReactNode;
  description?: ReactNode;
  undoLabel: string;
  onUndo: () => void;
  duration?: number;
};

export function showUndoToast({
  title,
  description,
  undoLabel,
  onUndo,
  duration = undoToastDuration,
}: UndoToastOptions): string {
  let undone = false;

  const id = toast({
    title,
    description,
    duration,
    action: {
      label: undoLabel,
      onClick: () => {
        if (undone) {
          return;
        }

        undone = true;
        onUndo();
        dismissToast(id);
      },
    },
  });

  return id;
}
