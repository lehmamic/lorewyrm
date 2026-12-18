import { Command as CommandPrimitive } from 'cmdk';
import { Search } from 'lucide-react';
import { Dialog as RadixDialog, VisuallyHidden } from 'radix-ui';
import { type ComponentProps, type ReactNode, useRef } from 'react';

import { usePortalContainer } from '../../theme/portal-container';
import {
  CommandDialogPanel,
  CommandEmptyState,
  CommandFooterBar,
  CommandGroupBox,
  CommandHighlightMark,
  CommandHint,
  CommandInputField,
  CommandInputWrapper,
  CommandItemBox,
  CommandItemDescription,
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

type CommandInputProps = ComponentProps<typeof CommandPrimitive.Input> & {
  start?: ReactNode;
};

export function CommandInput({ start, ...props }: CommandInputProps) {
  return (
    <CommandInputWrapper>
      {start ?? <Search aria-hidden />}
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
  description?: ReactNode;
  shortcut?: string;
};

export function CommandItem({ icon, description, shortcut, children, ...props }: CommandItemProps) {
  return (
    <CommandItemBox {...props}>
      {icon && <CommandItemIcon aria-hidden>{icon}</CommandItemIcon>}
      <CommandItemLabel>{children}</CommandItemLabel>
      {description && (
        <>
          {' '}
          <CommandItemDescription>{description}</CommandItemDescription>
        </>
      )}
      {shortcut && <CommandShortcut>{shortcut}</CommandShortcut>}
    </CommandItemBox>
  );
}

function toSegments(text: string, positions: readonly number[]) {
  const marked = new Set(positions);
  const segments: { start: number; text: string; isMarked: boolean }[] = [];

  for (let index = 0; index < text.length; index += 1) {
    const isMarked = marked.has(index);
    const last = segments.at(-1);

    if (last?.isMarked === isMarked) {
      last.text += text[index];
    } else {
      segments.push({ start: index, text: text[index], isMarked });
    }
  }

  return segments;
}

export function CommandHighlight({ text, positions }: { text: string; positions: readonly number[] }) {
  return toSegments(text, positions).map((segment) =>
    segment.isMarked ? <CommandHighlightMark key={segment.start}>{segment.text}</CommandHighlightMark> : segment.text,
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
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  children: ReactNode;
};

export function CommandDialog({
  open,
  defaultOpen,
  onOpenChange,
  title,
  description,
  footer,
  onEscapeKeyDown,
  children,
  ...props
}: CommandDialogProps) {
  const container = usePortalContainer();
  const previousFocus = useRef<Element | null>(null);

  return (
    <RadixDialog.Root open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <RadixDialog.Portal container={container}>
        <DialogOverlay>
          <CommandDialogPanel
            {...(description ? {} : { 'aria-describedby': undefined })}
            onEscapeKeyDown={onEscapeKeyDown}
            onOpenAutoFocus={() => {
              previousFocus.current = document.activeElement;
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              const isFocusFree = document.activeElement === null || document.activeElement === document.body;
              if (isFocusFree && previousFocus.current instanceof HTMLElement) {
                previousFocus.current.focus({ preventScroll: true });
              }
            }}
          >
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
