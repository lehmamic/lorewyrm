import type { HTMLAttributes, Ref } from 'react';

import { BadgeLabel, StyledRarityBadge } from '../core/badge.styled';
import type { RarityLevel } from './rarity-level';

export type RarityBadgeProps = HTMLAttributes<HTMLSpanElement> & {
  level: RarityLevel;
  ref?: Ref<HTMLSpanElement>;
};

export function RarityBadge({ level, children, ...props }: RarityBadgeProps) {
  return (
    <StyledRarityBadge $level={level} {...props}>
      <BadgeLabel>{children}</BadgeLabel>
    </StyledRarityBadge>
  );
}
