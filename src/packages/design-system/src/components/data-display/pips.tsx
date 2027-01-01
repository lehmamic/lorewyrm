import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

import { Pip, PipButton, PipList, PipsHeader, PipsLabel, PipsNote, PipsRoot, PipsValue } from './pips.styled';

export type PipsProps = {
  label: string;
  shownLabel?: ReactNode;
  note?: ReactNode;
  used: number;
  max: number;
  valueLabel: string;
  pipLabel: (position: number) => string;
  onUsedChange?: (used: number) => void;
  className?: string;
};

export function Pips({
  label,
  shownLabel = label,
  note,
  used,
  max,
  valueLabel,
  pipLabel,
  onUsedChange,
  className,
}: PipsProps) {
  const positions = Array.from({ length: Math.max(0, max) }, (_, index) => index);

  return (
    <PipsRoot role="group" aria-label={`${label}: ${valueLabel}`} className={className}>
      <PipsHeader>
        <PipsLabel>{shownLabel}</PipsLabel>
        <PipsValue>{valueLabel}</PipsValue>
      </PipsHeader>
      {note && <PipsNote>{note}</PipsNote>}
      <PipList>
        {positions.map((index) => {
          const isUsed = index < used;
          const mark = isUsed && <Check aria-hidden />;
          return onUsedChange ? (
            <PipButton
              key={index}
              type="button"
              role="checkbox"
              aria-checked={isUsed}
              aria-label={pipLabel(index + 1)}
              onClick={() => onUsedChange(isUsed ? used - 1 : used + 1)}
            >
              {mark}
            </PipButton>
          ) : (
            <Pip key={index} aria-hidden data-used={isUsed || undefined}>
              {mark}
            </Pip>
          );
        })}
      </PipList>
    </PipsRoot>
  );
}
