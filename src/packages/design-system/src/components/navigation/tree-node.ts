import type { ReactNode } from 'react';

export type TreeNode = {
  id: string;
  label: string;
  icon?: ReactNode;
  trailing?: ReactNode;
  isMuted?: boolean;
  children?: TreeNode[];
};
