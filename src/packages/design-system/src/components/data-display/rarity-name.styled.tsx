import { styled } from 'next-yak';

import { rarityColor } from '../../styles/rarity';
import type { RarityLevel } from './rarity-level';

export const StyledRarityName = styled.span<{ $level: RarityLevel }>`
  color: ${({ $level }) => rarityColor($level)};
`;
