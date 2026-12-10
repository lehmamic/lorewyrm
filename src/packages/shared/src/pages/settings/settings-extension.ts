import type { ReactNode } from 'react';

export type SettingsExtension = {
  id: string;
  label: ReactNode;
  icon?: ReactNode;
  element: ReactNode;
};
