import type { ReactNode } from 'react';

export type TreeNode = {
  id: string;
  label: string;
  icon?: ReactNode;
  trailing?: ReactNode;
  children?: TreeNode[];
};
