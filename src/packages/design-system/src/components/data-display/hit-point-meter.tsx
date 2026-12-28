import { Tone } from '../core/tone';
import { MeterRoot, MeterTemporary, MeterTrack } from './hit-point-meter.styled';
import { Progress } from './progress';

export type HitPointMeterProps = {
  label: string;
  current: number;
  max: number;
  valueLabel: string;
  temporary?: number;
  className?: string;
};

function toneOf(current: number, max: number): Tone {
  if (current * 4 <= max) {
    return Tone.Danger;
  }
  return current * 2 <= max ? Tone.Warning : Tone.Success;
}

export function HitPointMeter({ label, current, max, valueLabel, temporary = 0, className }: HitPointMeterProps) {
  return (
    <MeterRoot className={className}>
      <MeterTrack $share={Math.max(max, 1)}>
        <Progress value={current} max={max} label={label} valueLabel={valueLabel} tone={toneOf(current, max)} />
      </MeterTrack>
      {temporary > 0 && <MeterTemporary aria-hidden data-temporary $share={temporary} />}
    </MeterRoot>
  );
}
