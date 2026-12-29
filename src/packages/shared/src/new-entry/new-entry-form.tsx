import { useLingui } from '@lingui/react/macro';
import { type MouseEvent, type ReactNode, useCallback, useEffect, useRef } from 'react';
import {
  type BlockerFunction,
  NavigationType,
  useBeforeUnload,
  useBlocker,
  useLocation,
  useNavigate,
} from 'react-router';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  ButtonVariant,
} from '@lorewyrm/design-system';

import { UnsavedInputScope, useUnsavedInput } from '../app-steering/unsaved-input-context';
import { usePlatform } from '../platform/platform-context';
import { newEntryKey } from './new-entry-url';

const createdState = { hasCreatedEntry: true };

function LeaveGuard({ children }: { children: ReactNode }) {
  const { t } = useLingui();
  const { asksBeforeClosing } = usePlatform();
  const unsavedInput = useUnsavedInput();
  const origin = useRef<HTMLElement>(null);
  const blocker = useBlocker(
    useCallback<BlockerFunction>(
      ({ currentLocation, nextLocation, historyAction }) => {
        const isOpeningCreated =
          historyAction === NavigationType.Replace && (nextLocation.state as unknown) === createdState;
        const isLeaving =
          nextLocation.pathname !== currentLocation.pathname ||
          newEntryKey(nextLocation.search) !== newEntryKey(currentLocation.search);

        const isBlocked = isLeaving && !isOpeningCreated && (unsavedInput?.exists() ?? false);
        if (isBlocked) {
          origin.current = document.activeElement as HTMLElement | null;
        }
        return isBlocked;
      },
      [unsavedInput],
    ),
  );

  // Closing the dialog the usual way would block the navigation again
  const discard = (event: MouseEvent) => {
    event.preventDefault();
    blocker.proceed?.();
  };

  useBeforeUnload(
    useCallback(
      (event) => {
        if (asksBeforeClosing && unsavedInput?.exists()) {
          event.preventDefault();
        }
      },
      [asksBeforeClosing, unsavedInput],
    ),
  );

  return (
    <>
      {children}
      <AlertDialog
        open={blocker.state === 'blocked'}
        onOpenChange={(isOpen) => !isOpen && blocker.state === 'blocked' && blocker.reset()}
      >
        <AlertDialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            origin.current?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle>{t`Discard your input?`}</AlertDialogTitle>
            <AlertDialogDescription>{t`When you leave this form, your input is lost.`}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t`Keep editing`}</AlertDialogCancel>
            <AlertDialogAction variant={ButtonVariant.Destructive} onClick={discard}>
              {t`Discard`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function NewEntryForm({ children }: { children: ReactNode }) {
  const { search } = useLocation();

  return (
    <UnsavedInputScope key={newEntryKey(search)}>
      <LeaveGuard>{children}</LeaveGuard>
    </UnsavedInputScope>
  );
}

export function useOpenCreatedEntry(): (path: string) => void {
  const navigate = useNavigate();
  const isShown = useRef(false);

  useEffect(() => {
    isShown.current = true;
    return () => {
      isShown.current = false;
    };
  }, []);

  return useCallback(
    (path) => {
      if (isShown.current) {
        void navigate(path, { replace: true, state: createdState });
      }
    },
    [navigate],
  );
}
