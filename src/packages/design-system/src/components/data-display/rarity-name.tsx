import type { HTMLAttributes, Ref } from 'react';

import type { RarityLevel } from './rarity-level';
import { StyledRarityName } from './rarity-name.styled';

export type RarityNameProps = HTMLAttributes<HTMLSpanElement> & {
  level: RarityLevel;
  ref?: Ref<HTMLSpanElement>;
};

export function RarityName({ level, ...props }: RarityNameProps) {
  return <StyledRarityName $level={level} {...props} />;
}
