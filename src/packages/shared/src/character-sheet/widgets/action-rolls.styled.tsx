import { styled } from 'next-yak';

import { RollButton } from '../../rolls/roll-button';

export const DamageList = styled.span`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1) var(--space-2);
  min-width: 0;
  max-width: 100%;
`;

export const DamagePart = styled.span`
  display: inline-flex;
  flex-wrap: var(--damage-part-wrap, nowrap);
  align-items: center;
  gap: var(--space-1) var(--space-2);
  min-width: 0;
  max-width: 100%;
`;

export const DamageJoiner = styled.span`
  flex: none;
  color: var(--muted);
  font-size: var(--font-size-xs);
`;

export const DamageLabel = styled.span`
  min-width: 0;
  color: var(--muted);
  font-size: var(--font-size-xs);
`;

export const AlternativeRollButton = styled(RollButton)`
  border-style: dashed;
  font-weight: var(--font-weight-regular);
`;

export const HitText = styled.span`
  display: inline-flex;
  align-items: center;
  min-width: 0;
  min-height: var(--control-height-sm);
  color: var(--text);
  font-weight: var(--font-weight-semibold);
  font-variant-numeric: tabular-nums;

  @media (pointer: coarse) {
    min-height: calc(var(--space-12) - var(--space-1));
  }
`;
