import { css, styled } from 'next-yak';

import { mainArea } from '@lorewyrm/design-system';

// Fingers need 44px, the controls of a tile are smaller for a mouse.
const touchTarget = 'calc(var(--space-12) - var(--space-1))';

export const ScoreGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--space-3);

  @container ${mainArea.belowLaptop} {
    grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--space-12) * 3)), 1fr));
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

  @media (pointer: coarse) {
    & input,
    & [role='combobox'],
    & [data-size] {
      min-height: ${touchTarget};
    }

    & [data-size] button {
      min-width: ${touchTarget};
    }
  }
`;

// Below the controls, so that they stay on one line across tiles.
export const ScoreMark = styled.div`
  align-self: flex-start;
  max-width: 100%;
  margin-top: auto;
`;

export const ScoreName = styled.span`
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  overflow-wrap: anywhere;
`;

export const ScoreBase = styled.p`
  margin: 0;
  color: var(--text-2);
  font-size: var(--font-size-xl);
  font-variant-numeric: tabular-nums;
`;

export const ScoreModifier = styled.p`
  margin: 0;
  color: var(--text);
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-bold);
  font-variant-numeric: tabular-nums;
  line-height: var(--line-height-tight);
`;

export const ScoreTotal = styled.p<{ $isLarge: boolean }>`
  margin: 0;
  color: var(--text-2);
  font-size: var(--font-size-sm);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;

  ${({ $isLarge }) =>
    $isLarge &&
    css`
      color: var(--text);
      font-size: var(--font-size-md);
      font-weight: var(--font-weight-semibold);
    `}
`;

export const ScoreLine = styled.p`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-xs);
  overflow-wrap: anywhere;
`;

export const ScoreBonusRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
`;

export const ScoreBonusOrigin = styled.span`
  color: var(--muted);
  font-size: var(--font-size-xs);
  overflow-wrap: anywhere;
`;

export const ScoreBonusButtons = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);

  & button {
    min-width: ${touchTarget};
    height: ${touchTarget};
  }

  & button[aria-pressed='true'] {
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--accent-text);
  }
`;

export const ScoreReason = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  color: var(--muted);
  font-size: var(--font-size-xs);
  overflow-wrap: anywhere;
`;
