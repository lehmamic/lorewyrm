import type { ReactNode } from 'react';

export type CreationHost = {
  coverUrl?: string | null;
  renderAvatar?: (onEdit: (() => void) | undefined) => ReactNode;
  renderPictures?: (save: () => Promise<boolean>) => ReactNode;
  renderPlayer?: (runAfterSave: (change: () => Promise<unknown>) => Promise<boolean>) => ReactNode;
  close?: (name: string) => void;
};
