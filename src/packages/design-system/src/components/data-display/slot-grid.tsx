import { TriangleAlert } from 'lucide-react';
import { type ReactNode, useId } from 'react';

import {
  SlotGridCells,
  SlotGridEmptyCell,
  SlotGridHeader,
  SlotGridItem,
  SlotGridLabel,
  SlotGridRoot,
  SlotGridSlot,
  SlotGridUsage,
} from './slot-grid.styled';

export type SlotGridItemData = { id: string; name: ReactNode; size: number };

export type SlotGridSlotData = {
  id: string;
  label: string;
  size: number;
  items: SlotGridItemData[];
  usageLabel: string;
};

export type SlotGridProps = {
  label: string;
  slots: SlotGridSlotData[];
  className?: string;
};

function Slot({ slot }: { slot: SlotGridSlotData }) {
  const labelId = useId();
  const used = slot.items.reduce((total, item) => total + item.size, 0);
  const isOverfull = used > slot.size;

  return (
    <SlotGridSlot $isOverfull={isOverfull} data-overfull={isOverfull || undefined}>
      <SlotGridHeader>
        <SlotGridLabel id={labelId}>{slot.label}</SlotGridLabel>
        <SlotGridUsage $isOverfull={isOverfull}>
          {isOverfull && <TriangleAlert aria-hidden />}
          {slot.usageLabel}
        </SlotGridUsage>
      </SlotGridHeader>
      <SlotGridCells aria-labelledby={labelId}>
        {slot.items.map((item, index) => (
          <SlotGridItem key={`${item.id}-${index}`} $size={Math.max(1, item.size)}>
            {item.name}
          </SlotGridItem>
        ))}
        {Array.from({ length: Math.max(0, slot.size - used) }, (_, index) => (
          <SlotGridEmptyCell key={`empty-${index}`} aria-hidden />
        ))}
      </SlotGridCells>
    </SlotGridSlot>
  );
}

export function SlotGrid({ label, slots, className }: SlotGridProps) {
  return (
    <SlotGridRoot role="group" aria-label={label} className={className}>
      {slots.map((slot) => (
        <Slot key={slot.id} slot={slot} />
      ))}
    </SlotGridRoot>
  );
}
