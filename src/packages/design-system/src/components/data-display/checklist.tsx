import { Check, Clock } from 'lucide-react';
import type { ReactNode } from 'react';

import { VisuallyHidden } from '../core/visually-hidden';
import {
  ChecklistDescription,
  ChecklistMarker,
  ChecklistRoot,
  ChecklistRow,
  ChecklistText,
  ChecklistTitle,
} from './checklist.styled';
import { ChecklistItemState } from './checklist-item-state';

export type ChecklistItem = {
  id: string;
  title: ReactNode;
  state: ChecklistItemState;
  stateLabel: string;
  description?: ReactNode;
  action?: ReactNode;
};

export type ChecklistProps = {
  items: ChecklistItem[];
  'aria-label'?: string;
};

export function Checklist({ items, ...props }: ChecklistProps) {
  return (
    <ChecklistRoot aria-label={props['aria-label']}>
      {items.map((item) => (
        <ChecklistRow key={item.id} $state={item.state}>
          <ChecklistMarker $state={item.state} aria-hidden>
            {item.state === ChecklistItemState.Done && <Check />}
            {item.state === ChecklistItemState.Planned && <Clock />}
          </ChecklistMarker>
          <ChecklistText>
            <ChecklistTitle $state={item.state}>
              {item.title}
              <VisuallyHidden> ({item.stateLabel})</VisuallyHidden>
            </ChecklistTitle>
            {item.description && <ChecklistDescription>{item.description}</ChecklistDescription>}
          </ChecklistText>
          {item.action}
        </ChecklistRow>
      ))}
    </ChecklistRoot>
  );
}
