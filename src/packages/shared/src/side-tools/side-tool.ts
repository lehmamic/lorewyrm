import type { MessageDescriptor } from '@lingui/core';
import type { ComponentType, ReactNode } from 'react';

import type { CurrentView } from '../routing/use-current-view';

export type SideToolContentProps = { entry: string | null; campaignId: string | null };

export type SideToolWidth = { storageKey: string; min: number; initial: number; max: number };

export type SideTool = {
  id: string;
  icon: ReactNode;
  title: MessageDescriptor;
  Content: ComponentType<SideToolContentProps>;
  isAvailable?: (view: CurrentView) => boolean;
  width?: SideToolWidth;
  outlivesContext?: boolean;
};
