import { StatusDot } from '../core/status-dot';
import { Tone } from '../core/tone';
import { ActivityPillBody, ActivityPillHint, ActivityPillLabel, ActivityPillRoot } from './activity-pill.styled';

export type ActivityPillProps = {
  label: string | null;
  hint?: string;
};

export function ActivityPill({ label, hint }: ActivityPillProps) {
  return (
    <ActivityPillRoot role="status">
      {label && (
        <ActivityPillBody>
          <StatusDot tone={Tone.Accent} pulse />
          <ActivityPillLabel>{label}</ActivityPillLabel>
          {hint && <ActivityPillHint>{hint}</ActivityPillHint>}
        </ActivityPillBody>
      )}
    </ActivityPillRoot>
  );
}
