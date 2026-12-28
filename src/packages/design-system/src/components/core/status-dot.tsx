import type { ReactNode } from 'react';

import { Dot, DotIcon, StatusDotRoot } from './status-dot.styled';
import { Tone } from './tone';
import { VisuallyHidden } from './visually-hidden';

export type StatusDotProps = {
  tone?: Tone;
  pulse?: boolean;
  label?: string;
  icon?: ReactNode;
  className?: string;
};

export function StatusDot({ tone = Tone.Neutral, pulse, label, icon, className }: StatusDotProps) {
  return (
    <StatusDotRoot className={className} aria-hidden={label ? undefined : true}>
      {icon ? (
        <DotIcon $tone={tone} aria-hidden>
          {icon}
        </DotIcon>
      ) : (
        <Dot $tone={tone} $pulse={pulse} />
      )}
      {label && <VisuallyHidden>{label}</VisuallyHidden>}
    </StatusDotRoot>
  );
}
