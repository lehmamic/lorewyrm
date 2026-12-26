import { styled } from 'next-yak';

import { RollButton } from '../../rolls/roll-button';

export const ValueRollButton = styled(RollButton)`
  flex: none;
  gap: var(--space-1);
  padding-inline: var(--space-1-5);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
`;

export const RowRollButton = styled(RollButton)`
  flex: none;
  gap: var(--space-1);
  padding-inline: var(--space-1);

  @media (pointer: fine) {
    min-height: var(--control-height-xs);
    padding-block: 0;
  }
`;
