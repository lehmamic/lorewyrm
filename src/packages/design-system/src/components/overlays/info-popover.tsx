import { type MouseEvent, type PointerEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';

import { InfoPopoverButton, InfoPopoverPanel, InfoPopoverTitle } from './info-popover.styled';
import { Popover, PopoverTrigger } from './popover';

const openDelay = 220;
const closeDelay = 150;

type Opening = 'closed' | 'hovered' | 'activated';

type InfoPopoverTriggerContent =
  { text: ReactNode; icon?: never; label?: never } | { icon: ReactNode; label: string; text?: never };

export type InfoPopoverProps = InfoPopoverTriggerContent & {
  title?: ReactNode;
  children: ReactNode;
};

export function InfoPopover({ text, icon, label, title, children }: InfoPopoverProps) {
  const [opening, setOpening] = useState<Opening>('closed');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const timer = useRef<number>(undefined);
  const isPointerOverTrigger = useRef(false);
  const returnsFocus = useRef(false);
  const triggerId = useId();
  const titleId = useId();

  const cancelTimer = () => window.clearTimeout(timer.current);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const activate = () => {
    returnsFocus.current = true;
    setOpening('activated');
  };

  const handleClick = (event: MouseEvent) => {
    event.preventDefault();
    cancelTimer();
    if (opening === 'activated') {
      setOpening('closed');
      return;
    }
    activate();
    contentRef.current?.focus();
  };

  const handleTriggerPointerMove = (event: PointerEvent) => {
    // Why: the browser also sends an enter when the trigger appears under a resting pointer.
    if (event.pointerType !== 'mouse' || isPointerOverTrigger.current) {
      return;
    }
    isPointerOverTrigger.current = true;
    cancelTimer();
    if (opening === 'closed') {
      timer.current = window.setTimeout(() => {
        returnsFocus.current = false;
        setOpening('hovered');
      }, openDelay);
    }
  };

  const handlePointerLeave = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') {
      return;
    }
    isPointerOverTrigger.current = false;
    cancelTimer();
    if (opening === 'hovered') {
      timer.current = window.setTimeout(() => setOpening('closed'), closeDelay);
    }
  };

  const handleCloseAutoFocus = (event: Event) => {
    event.preventDefault();
    const focused = document.activeElement;
    const isFocusLost = !focused || focused === document.body || contentRef.current?.contains(focused);
    if (returnsFocus.current && isFocusLost) {
      triggerRef.current?.focus({ preventScroll: true });
    }
  };

  return (
    <Popover
      open={opening !== 'closed'}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          cancelTimer();
          setOpening('closed');
        }
      }}
    >
      <PopoverTrigger asChild>
        <InfoPopoverButton
          ref={triggerRef}
          id={triggerId}
          type="button"
          $isIcon={label !== undefined}
          aria-label={label}
          onClick={handleClick}
          onPointerMove={handleTriggerPointerMove}
          onPointerLeave={handlePointerLeave}
        >
          {icon ?? text}
        </InfoPopoverButton>
      </PopoverTrigger>
      <InfoPopoverPanel
        ref={contentRef}
        aria-labelledby={title ? titleId : triggerId}
        onPointerEnter={cancelTimer}
        onPointerLeave={handlePointerLeave}
        onPointerDown={activate}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (returnsFocus.current) {
            contentRef.current?.focus();
          }
        }}
        onEscapeKeyDown={() => {
          returnsFocus.current = true;
        }}
        onCloseAutoFocus={handleCloseAutoFocus}
      >
        {title && <InfoPopoverTitle id={titleId}>{title}</InfoPopoverTitle>}
        {children}
      </InfoPopoverPanel>
    </Popover>
  );
}
