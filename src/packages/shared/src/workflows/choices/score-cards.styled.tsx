import { styled } from 'next-yak';

import { mainArea } from '@lorewyrm/design-system';

export const ScoreGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-3);

  @container ${mainArea.belowLaptop} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

export const ScoreCard = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  padding: var(--space-3);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
`;

export const ScoreTotals = styled.p`
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
  margin: 0;
  font-variant-numeric: tabular-nums;
`;

export const ScoreTotal = styled.span`
  color: var(--text);
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-bold);
  line-height: var(--line-height-tight);
`;

export const ScoreModifier = styled.span`
  color: var(--text-2);
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-semibold);
`;

export const ScoreBonus = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-xs);
  overflow-wrap: anywhere;
`;
