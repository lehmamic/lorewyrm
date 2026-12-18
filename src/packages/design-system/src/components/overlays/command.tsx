import { Command as CommandPrimitive } from 'cmdk';
import { Search } from 'lucide-react';
import { Dialog as RadixDialog, VisuallyHidden } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';

import { usePortalContainer } from '../../theme/portal-container';
import {
  CommandDialogPanel,
  CommandEmptyState,
  CommandFooterBar,
  CommandGroupBox,
  CommandHint,
  CommandInputField,
  CommandInputWrapper,
  CommandItemBox,
  CommandItemIcon,
  CommandItemLabel,
  CommandKey,
  CommandListBox,
  CommandRoot,
  CommandSeparatorLine,
  CommandShortcutText,
} from './command.styled';
import { DialogOverlay } from './dialog.styled';

export function Command(props: ComponentProps<typeof CommandPrimitive>) {
  return <CommandRoot loop {...props} />;
}

export function CommandInput(props: ComponentProps<typeof CommandPrimitive.Input>) {
  return (
    <CommandInputWrapper>
      <Search aria-hidden />
      <CommandInputField autoComplete="off" spellCheck={false} {...props} />
    </CommandInputWrapper>
  );
}

export function CommandList(props: ComponentProps<typeof CommandPrimitive.List>) {
  return <CommandListBox {...props} />;
}

export function CommandEmpty(props: ComponentProps<typeof CommandPrimitive.Empty>) {
  return <CommandEmptyState {...props} />;
}

export function CommandGroup(props: ComponentProps<typeof CommandPrimitive.Group>) {
  return <CommandGroupBox {...props} />;
}

type CommandItemProps = ComponentProps<typeof CommandPrimitive.Item> & {
  icon?: ReactNode;
  shortcut?: string;
};

export function CommandItem({ icon, shortcut, children, ...props }: CommandItemProps) {
  return (
    <CommandItemBox {...props}>
      {icon && <CommandItemIcon aria-hidden>{icon}</CommandItemIcon>}
      <CommandItemLabel>{children}</CommandItemLabel>
      {shortcut && <CommandShortcut>{shortcut}</CommandShortcut>}
    </CommandItemBox>
  );
}

export function CommandShortcut(props: ComponentProps<'span'>) {
  return <CommandShortcutText translate="no" aria-hidden {...props} />;
}

export function CommandSeparator(props: ComponentProps<typeof CommandPrimitive.Separator>) {
  return <CommandSeparatorLine {...props} />;
}

export type CommandFooterHint = {
  keys: string[];
  label: string;
};

export function CommandFooter({ hints }: { hints: CommandFooterHint[] }) {
  return (
    <CommandFooterBar>
      {hints.map((hint) => (
        <CommandHint key={hint.label}>
          {hint.keys.map((key) => (
            <CommandKey key={key} translate="no">
              {key}
            </CommandKey>
          ))}
          {hint.label}
        </CommandHint>
      ))}
    </CommandFooterBar>
  );
}

type CommandDialogProps = Omit<ComponentProps<typeof CommandPrimitive>, 'title'> & {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description?: string;
  footer?: ReactNode;
  children: ReactNode;
};

export function CommandDialog({
  open,
  defaultOpen,
  onOpenChange,
  title,
  description,
  footer,
  children,
  ...props
}: CommandDialogProps) {
  const container = usePortalContainer();
  return (
    <RadixDialog.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <RadixDialog.Portal container={container}>
        <DialogOverlay>
          <CommandDialogPanel {...(description ? {} : { 'aria-describedby': undefined })}>
            <VisuallyHidden.Root>
              <RadixDialog.Title>{title}</RadixDialog.Title>
              {description && <RadixDialog.Description>{description}</RadixDialog.Description>}
            </VisuallyHidden.Root>
            <Command label={title} {...props}>
              {children}
            </Command>
            {footer}
          </CommandDialogPanel>
        </DialogOverlay>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
