import { Dot, StatusDotRoot } from './status-dot.styled';
import { Tone } from './tone';
import { VisuallyHidden } from './visually-hidden';

export type StatusDotProps = {
  tone?: Tone;
  pulse?: boolean;
  label?: string;
  className?: string;
};

export function StatusDot({ tone = Tone.Neutral, pulse, label, className }: StatusDotProps) {
  return (
    <StatusDotRoot className={className} aria-hidden={label ? undefined : true}>
      <Dot $tone={tone} $pulse={pulse} />
      {label && <VisuallyHidden>{label}</VisuallyHidden>}
    </StatusDotRoot>
  );
}
