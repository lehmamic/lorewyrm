import { type KeyboardEvent, type PointerEvent, type ReactNode, useState } from 'react';

import { AppShellAsideContent, AppShellAsideHandle, AppShellAsideRoot } from './app-shell-aside.styled';
import { AppShellAsideKind } from './app-shell-aside-kind';

const keyboardStep = 24;

export type AppShellAsideProps = {
  label: string;
  resizeLabel: string;
  width: number;
  minWidth: number;
  maxWidth: number;
  onWidthChange: (width: number) => void;
  id?: string;
  kind?: AppShellAsideKind;
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void;
  children: ReactNode;
};

function shownWidth(handle: HTMLElement, width: number) {
  return Math.min(width, handle.parentElement?.offsetWidth || width);
}

type Drag = { startX: number; startWidth: number };

export function AppShellAside({
  label,
  resizeLabel,
  width,
  minWidth,
  maxWidth,
  onWidthChange,
  id,
  kind = AppShellAsideKind.Host,
  onKeyDown,
  children,
}: AppShellAsideProps) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const resize = (next: number) => onWidthChange(Math.round(Math.min(maxWidth, Math.max(minWidth, next))));

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ startX: event.clientX, startWidth: shownWidth(event.currentTarget, width) });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const current = shownWidth(event.currentTarget, width);
    const widths: Partial<Record<string, number>> = {
      ArrowLeft: current + keyboardStep,
      ArrowRight: current - keyboardStep,
      Home: minWidth,
      End: maxWidth,
    };
    const next = widths[event.key];
    if (next !== undefined) {
      event.preventDefault();
      resize(next);
    }
  }

  return (
    <AppShellAsideRoot
      data-shell-aside={kind}
      id={id}
      aria-label={label}
      $width={width}
      $minWidth={minWidth}
      onKeyDown={onKeyDown}
    >
      <AppShellAsideHandle
        role="separator"
        aria-orientation="vertical"
        aria-label={resizeLabel}
        aria-valuenow={width}
        aria-valuemin={minWidth}
        aria-valuemax={maxWidth}
        tabIndex={0}
        data-dragging={drag ? '' : undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={(event) => drag && resize(drag.startWidth + drag.startX - event.clientX)}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={handleKeyDown}
      />
      <AppShellAsideContent>{children}</AppShellAsideContent>
    </AppShellAsideRoot>
  );
}
