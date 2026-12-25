import { Check } from 'lucide-react';
import { Toggle } from 'radix-ui';
import type { ReactNode } from 'react';

import {
  ToggleTileButton,
  ToggleTileCheck,
  ToggleTileFooter,
  ToggleTileIcon,
  ToggleTileName,
  ToggleTileRoot,
} from './toggle-tile.styled';

export type ToggleTileProps = {
  icon: ReactNode;
  isPressed: boolean;
  onPressedChange: (isPressed: boolean) => void;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
};

export function ToggleTile({ icon, isPressed, onPressedChange, children, footer, className }: ToggleTileProps) {
  return (
    <ToggleTileRoot className={className} $isPressed={isPressed}>
      <Toggle.Root asChild pressed={isPressed} onPressedChange={onPressedChange}>
        <ToggleTileButton type="button">
          <ToggleTileCheck aria-hidden $isShown={isPressed}>
            <Check />
          </ToggleTileCheck>
          <ToggleTileIcon $isPressed={isPressed}>{icon}</ToggleTileIcon>
          <ToggleTileName>{children}</ToggleTileName>
        </ToggleTileButton>
      </Toggle.Root>
      {footer && <ToggleTileFooter>{footer}</ToggleTileFooter>}
    </ToggleTileRoot>
  );
}
