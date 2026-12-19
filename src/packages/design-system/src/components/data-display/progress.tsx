import { Tone } from '../core/tone';
import { ProgressIndicator, ProgressRoot } from './progress.styled';
import { ProgressSize } from './progress-size';

export type ProgressProps = {
  value?: number | null;
  max?: number;
  label: string;
  valueLabel?: string;
  tone?: Tone;
  size?: ProgressSize;
  className?: string;
};

export function Progress({
  value,
  max = 100,
  label,
  valueLabel,
  tone = Tone.Brand,
  size = ProgressSize.Medium,
  className,
}: ProgressProps) {
  const indeterminate = value === null || value === undefined;
  const clamped = indeterminate ? 0 : Math.min(Math.max(value, 0), max);
  const percent = max > 0 ? (clamped / max) * 100 : 0;

  return (
    <ProgressRoot
      value={indeterminate ? null : clamped}
      max={max > 0 ? max : 1}
      aria-label={label}
      aria-valuetext={valueLabel}
      getValueLabel={valueLabel ? () => valueLabel : undefined}
      $size={size}
      className={className}
    >
      <ProgressIndicator $tone={tone} $offset={indeterminate ? '0%' : `-${100 - percent}%`} />
    </ProgressRoot>
  );
}
