import { Check, ChevronRight } from 'lucide-react';
import { DropdownMenu as RadixDropdownMenu } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';

import { usePortalContainer } from '../../theme/portal-container';
import {
  MenuCheckboxItem,
  MenuContent,
  MenuIndicator,
  MenuItem,
  MenuItemLabel,
  MenuLabel,
  MenuRadioDot,
  MenuRadioItem,
  MenuSeparator,
  MenuShortcut,
  MenuSubContent,
  MenuSubTrigger,
} from './dropdown-menu.styled';
import { DropdownMenuRadioIndicator } from './dropdown-menu-radio-indicator';

export const DropdownMenu = RadixDropdownMenu.Root;
export const DropdownMenuTrigger = RadixDropdownMenu.Trigger;
export const DropdownMenuGroup = RadixDropdownMenu.Group;
export const DropdownMenuRadioGroup = RadixDropdownMenu.RadioGroup;
export const DropdownMenuSub = RadixDropdownMenu.Sub;

export function DropdownMenuContent({
  align = 'start',
  sideOffset = 6,
  collisionPadding = 8,
  ...props
}: ComponentProps<typeof RadixDropdownMenu.Content>) {
  const container = usePortalContainer();
  return (
    <RadixDropdownMenu.Portal container={container}>
      <MenuContent align={align} sideOffset={sideOffset} collisionPadding={collisionPadding} {...props} />
    </RadixDropdownMenu.Portal>
  );
}

type DropdownMenuItemProps = ComponentProps<typeof RadixDropdownMenu.Item> & {
  icon?: ReactNode;
  shortcut?: string;
  destructive?: boolean;
};

export function DropdownMenuItem({ icon, shortcut, destructive, children, asChild, ...props }: DropdownMenuItemProps) {
  if (asChild) {
    return (
      <MenuItem $destructive={destructive} asChild {...props}>
        {children}
      </MenuItem>
    );
  }

  return (
    <MenuItem $destructive={destructive} {...props}>
      {icon}
      <MenuItemLabel>{children}</MenuItemLabel>
      {shortcut && <DropdownMenuShortcut>{shortcut}</DropdownMenuShortcut>}
    </MenuItem>
  );
}

type DropdownMenuCheckboxItemProps = ComponentProps<typeof RadixDropdownMenu.CheckboxItem> & {
  shortcut?: string;
};

export function DropdownMenuCheckboxItem({ shortcut, children, ...props }: DropdownMenuCheckboxItemProps) {
  return (
    <MenuCheckboxItem {...props}>
      <MenuIndicator>
        <RadixDropdownMenu.ItemIndicator>
          <Check aria-hidden />
        </RadixDropdownMenu.ItemIndicator>
      </MenuIndicator>
      <MenuItemLabel>{children}</MenuItemLabel>
      {shortcut && <DropdownMenuShortcut>{shortcut}</DropdownMenuShortcut>}
    </MenuCheckboxItem>
  );
}

type DropdownMenuRadioItemProps = ComponentProps<typeof RadixDropdownMenu.RadioItem> & {
  indicator?: DropdownMenuRadioIndicator;
};

export function DropdownMenuRadioItem({
  indicator = DropdownMenuRadioIndicator.Dot,
  children,
  ...props
}: DropdownMenuRadioItemProps) {
  return (
    <MenuRadioItem {...props}>
      <MenuIndicator>
        <RadixDropdownMenu.ItemIndicator>
          {indicator === DropdownMenuRadioIndicator.Check ? <Check aria-hidden /> : <MenuRadioDot />}
        </RadixDropdownMenu.ItemIndicator>
      </MenuIndicator>
      <MenuItemLabel>{children}</MenuItemLabel>
    </MenuRadioItem>
  );
}

type DropdownMenuSubTriggerProps = ComponentProps<typeof RadixDropdownMenu.SubTrigger> & {
  icon?: ReactNode;
};

export function DropdownMenuSubTrigger({ icon, children, ...props }: DropdownMenuSubTriggerProps) {
  return (
    <MenuSubTrigger {...props}>
      {icon}
      <MenuItemLabel>{children}</MenuItemLabel>
      <ChevronRight aria-hidden />
    </MenuSubTrigger>
  );
}

export function DropdownMenuSubContent({
  sideOffset = 4,
  collisionPadding = 8,
  ...props
}: ComponentProps<typeof RadixDropdownMenu.SubContent>) {
  const container = usePortalContainer();
  return (
    <RadixDropdownMenu.Portal container={container}>
      <MenuSubContent sideOffset={sideOffset} collisionPadding={collisionPadding} {...props} />
    </RadixDropdownMenu.Portal>
  );
}

export function DropdownMenuLabel(props: ComponentProps<typeof RadixDropdownMenu.Label>) {
  return <MenuLabel {...props} />;
}

export function DropdownMenuSeparator(props: ComponentProps<typeof RadixDropdownMenu.Separator>) {
  return <MenuSeparator {...props} />;
}

export function DropdownMenuShortcut(props: ComponentProps<'span'>) {
  return <MenuShortcut translate="no" aria-hidden {...props} />;
}
