import { css, styled } from 'next-yak';

import { rarityColor, raritySoft } from '../../styles/rarity';
import { toneColor, toneSoft, toneText } from '../../styles/tone';
import type { RarityLevel } from '../data-display/rarity-level';
import { BadgeVariant } from './badge-variant';
import { Tone } from './tone';

const badgeFrame = css`
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-1);
  max-width: 100%;
  min-height: var(--control-height-xs);
  padding: 0 var(--space-2);
  border: var(--border-width) solid transparent;
  border-radius: var(--radius-full);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
  line-height: var(--line-height-tight);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;

  & svg {
    flex: none;
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
  }
`;

export const StyledBadge = styled.span<{ $tone: Tone; $variant: BadgeVariant }>`
  ${badgeFrame};

  ${({ $variant }) =>
    $variant === BadgeVariant.Soft &&
    css<{ $tone: Tone }>`
      background: ${({ $tone }) => toneSoft($tone)};
      color: ${({ $tone }) => toneText($tone)};
    `}

  ${({ $variant }) =>
    $variant === BadgeVariant.Outline &&
    css<{ $tone: Tone }>`
      border-color: ${({ $tone }) => ($tone === Tone.Neutral ? 'var(--border-strong)' : toneSoft($tone, 55))};
      background: transparent;
      color: ${({ $tone }) => toneColor($tone)};
    `}

  ${({ $variant }) =>
    $variant === BadgeVariant.Solid &&
    css<{ $tone: Tone }>`
      background: ${({ $tone }) =>
        $tone === Tone.Brand
          ? 'var(--grad-brand)'
          : $tone === Tone.Neutral
            ? 'var(--border-strong)'
            : toneColor($tone)};
      color: ${({ $tone }) => ($tone === Tone.Neutral ? 'var(--text)' : 'var(--on-accent)')};
    `}
`;

export const StyledRarityBadge = styled.span<{ $level: RarityLevel }>`
  ${badgeFrame};

  background: ${({ $level }) => raritySoft($level)};
  color: ${({ $level }) => rarityColor($level)};
`;

export const BadgeLabel = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
`;
