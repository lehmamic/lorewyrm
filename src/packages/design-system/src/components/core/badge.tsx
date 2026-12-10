import type { HTMLAttributes, ReactNode, Ref } from 'react';

import { BadgeLabel, StyledBadge } from './badge.styled';
import { BadgeVariant } from './badge-variant';
import { Tone } from './tone';

export type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: Tone;
  variant?: BadgeVariant;
  icon?: ReactNode;
  ref?: Ref<HTMLSpanElement>;
};

export function Badge({ tone = Tone.Neutral, variant = BadgeVariant.Soft, icon, children, ...props }: BadgeProps) {
  return (
    <StyledBadge $tone={tone} $variant={variant} {...props}>
      {icon}
      <BadgeLabel>{children}</BadgeLabel>
    </StyledBadge>
  );
}
