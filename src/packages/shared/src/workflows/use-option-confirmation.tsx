import { useLingui } from '@lingui/react/macro';
import { type KeyboardEvent, type ReactNode, type SyntheticEvent, useRef, useState } from 'react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@lorewyrm/design-system';

import type { OptionView } from './option-view';
import { ConfirmScope } from './use-option-confirmation.styled';

type Pending = { confirm: NonNullable<OptionView['confirm']>; choose: () => void };

export function useOptionConfirmation() {
  const { t } = useLingui();
  const [pending, setPending] = useState<Pending | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const origin = useRef<HTMLElement | null>(null);
  const surroundings = useRef<HTMLElement | null>(null);
  const hasJustAsked = useRef(false);

  const remember = ({ target, currentTarget }: SyntheticEvent) => {
    const control = target instanceof Element ? target.closest<HTMLElement>('button, input') : null;
    if (control && currentTarget.contains(control)) {
      origin.current = control;
      surroundings.current = control.parentElement?.closest<HTMLElement>('[tabindex]') ?? null;
    }
  };

  const startKey = () => {
    hasJustAsked.current = false;
  };
  // The dialog takes the focus while the key is down, so the same Enter would press its Cancel button.
  const endKey = (event: KeyboardEvent) => {
    if (hasJustAsked.current) {
      event.preventDefault();
    }
  };

  const ask = (confirm: OptionView['confirm'], choose: () => void) => {
    if (!confirm) {
      choose();
      return;
    }
    hasJustAsked.current = true;
    setPending({ confirm, choose });
    setIsOpen(true);
  };

  const wrap = (children: ReactNode) => (
    <ConfirmScope onFocusCapture={remember} onClickCapture={remember} onKeyDownCapture={startKey} onKeyDown={endKey}>
      {children}
      <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
        {pending && (
          <AlertDialogContent
            {...(pending.confirm.description ? {} : { 'aria-describedby': undefined })}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              const control = origin.current;
              const nearest = control?.matches(':disabled')
                ? control.parentElement?.querySelector<HTMLElement>('[role="spinbutton"]')
                : control;
              // A choice may take its control away, such as the button of a suggestion.
              const target = nearest?.isConnected ? nearest : surroundings.current;
              target?.focus();
            }}
          >
            <AlertDialogHeader>
              <AlertDialogTitle>{pending.confirm.title}</AlertDialogTitle>
              {pending.confirm.description && (
                <AlertDialogDescription>{pending.confirm.description}</AlertDialogDescription>
              )}
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t`Cancel`}</AlertDialogCancel>
              <AlertDialogAction onClick={pending.choose}>{t`Choose`}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </ConfirmScope>
  );

  return { ask, wrap };
}
