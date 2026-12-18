import { css, styled } from 'next-yak';

import { popIn } from '../../styles/motion';

export const DicePoolRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  padding: var(--space-2) var(--space-3);
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
`;

export const DicePoolHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
  min-width: 0;
`;

export const DicePoolText = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-0-5);
  min-width: 0;
`;

export const DicePoolLabel = styled.span`
  color: var(--muted);
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
  overflow-wrap: break-word;
`;

export const DicePoolCount = styled.span`
  color: var(--text);
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-bold);
  font-variant-numeric: tabular-nums;
  line-height: var(--line-height-tight);
`;

export const DicePoolDice = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1);
`;

export const DicePoolDie = styled.span<{ $isHit: boolean }>`
  display: grid;
  flex: none;
  place-items: center;
  min-width: var(--space-7);
  height: var(--space-7);
  padding: 0 var(--space-1);
  border: var(--border-width) solid var(--border-strong);
  border-radius: var(--radius-sm);
  background: var(--surface-2);
  color: var(--text-2);
  font-size: var(--font-size-sm);
  font-variant-numeric: tabular-nums;
  animation: ${popIn} var(--duration-base) var(--ease-out);

  ${({ $isHit }) =>
    $isHit &&
    css`
      border-color: var(--success);
      outline: var(--border-width) solid var(--success);
      background: var(--success-soft);
      color: var(--text);
      font-weight: var(--font-weight-bold);
    `}

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

export const DicePoolResult = styled.div`
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);

  &:empty {
    display: none;
  }
`;
