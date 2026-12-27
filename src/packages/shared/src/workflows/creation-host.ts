import type { ReactNode } from 'react';

// What a creation takes from where it runs. The preview of a plugin has none of it.
export type CreationHost = {
  coverUrl?: string | null;
  renderAvatar?: (onEdit: (() => void) | undefined) => ReactNode;
  // Changes the pictures after save has written the draft.
  renderPictures?: (save: () => Promise<boolean>) => ReactNode;
  // Only for a game master, who may leave the character as an empty shell.
  renderPlayer?: (runAfterSave: (change: () => Promise<unknown>) => Promise<boolean>) => ReactNode;
  close?: (name: string) => void;
};
