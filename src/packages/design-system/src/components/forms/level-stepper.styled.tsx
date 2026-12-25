import { styled } from 'next-yak';

export const LevelStepperRoot = styled.div`
  display: inline-flex;
  align-items: center;

  @media (pointer: coarse) {
    & button {
      min-width: calc(var(--space-12) - var(--space-1));
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;

export const LevelStepperValue = styled.span`
  min-width: var(--space-10);
  font-size: var(--font-size-sm);
  font-variant-numeric: tabular-nums;
  text-align: center;
  white-space: nowrap;
`;
