import { BadgeVariant } from '../core/badge-variant';
import { Tone } from '../core/tone';
import { VisuallyHidden } from '../core/visually-hidden';
import { Popover, PopoverContent, PopoverTrigger } from '../overlays/popover';
import { HintMarkBadge, HintMarkButton, HintMarkPanel, HintMarkReason, HintMarkTitle } from './hint-mark.styled';

export type HintMarkProps = {
  short: string;
  label: string;
  reason: string;
  tone?: Tone;
};

export function HintMark({ short, label, reason, tone = Tone.Neutral }: HintMarkProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <HintMarkButton type="button">
          <HintMarkBadge tone={tone} variant={BadgeVariant.Outline} aria-hidden>
            {short}
          </HintMarkBadge>
          <VisuallyHidden>{`${label}: ${reason}`}</VisuallyHidden>
        </HintMarkButton>
      </PopoverTrigger>
      <PopoverContent aria-label={label} align="end">
        <HintMarkPanel>
          <HintMarkTitle>{label}</HintMarkTitle>
          <HintMarkReason>{reason}</HintMarkReason>
        </HintMarkPanel>
      </PopoverContent>
    </Popover>
  );
}
