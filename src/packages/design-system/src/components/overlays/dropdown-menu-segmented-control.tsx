import type { KeyboardEvent } from 'react';

import type { SegmentedControlOption } from '../forms/segmented-control';
import { MenuSegmentedItem, MenuSegmentedRoot } from './dropdown-menu-segmented-control.styled';

export type DropdownMenuSegmentedControlProps = {
  options: SegmentedControlOption[];
  value: string;
  onValueChange: (value: string) => void;
  className?: string;
  'aria-label': string;
};

function moveBetweenSegments(event: KeyboardEvent<HTMLElement>) {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];

  if (!step) {
    return;
  }

  const segments = [
    ...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitemradio"]:not([data-disabled])'),
  ];
  const current = segments.indexOf(event.target as HTMLElement);

  event.preventDefault();
  event.stopPropagation();
  segments[(current + step + segments.length) % segments.length]?.focus();
}

export function DropdownMenuSegmentedControl({
  options,
  value,
  onValueChange,
  ...props
}: DropdownMenuSegmentedControlProps) {
  return (
    <MenuSegmentedRoot
      value={value}
      onValueChange={(next) => {
        if (next !== value) {
          onValueChange(next);
        }
      }}
      onKeyDown={moveBetweenSegments}
      {...props}
    >
      {options.map((option) => (
        <MenuSegmentedItem
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          aria-label={option['aria-label']}
          onSelect={(event) => event.preventDefault()}
        >
          {option.icon}
          {option.label}
        </MenuSegmentedItem>
      ))}
    </MenuSegmentedRoot>
  );
}
