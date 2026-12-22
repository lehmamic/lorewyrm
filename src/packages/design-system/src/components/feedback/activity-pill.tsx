import { StatusDot } from '../core/status-dot';
import { Tone } from '../core/tone';
import { ActivityPillBody, ActivityPillHint, ActivityPillLabel, ActivityPillRoot } from './activity-pill.styled';
import { ActivityPillPlacement } from './activity-pill-placement';

export type ActivityPillProps = {
  label: string | null;
  hint?: string;
  tone?: Tone;
  placement?: ActivityPillPlacement;
};

export function ActivityPill({
  label,
  hint,
  tone = Tone.Accent,
  placement = ActivityPillPlacement.Top,
}: ActivityPillProps) {
  return (
    <ActivityPillRoot $placement={placement} role="status">
      {label && (
        <ActivityPillBody>
          <StatusDot tone={tone} pulse={placement === ActivityPillPlacement.Top} />
          <ActivityPillLabel>{label}</ActivityPillLabel>
          {hint && <ActivityPillHint>{hint}</ActivityPillHint>}
        </ActivityPillBody>
      )}
    </ActivityPillRoot>
  );
}
