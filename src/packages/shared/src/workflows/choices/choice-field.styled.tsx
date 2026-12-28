import { css, styled } from 'next-yak';

// Stays the name of the group for screen readers.
const hidden = css`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;

export const ChoiceRoot = styled.fieldset`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
`;

export const ChoiceLegend = styled.legend<{ $isHidden?: boolean }>`
  padding: 0 0 var(--space-2);
  color: var(--text);
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-semibold);

  ${({ $isHidden }) => $isHidden && hidden};
`;

export const ChoiceError = styled.p`
  margin: 0;
  color: var(--danger);
  font-size: var(--font-size-sm);
`;

export const ChoiceHint = styled.p<{ $isHidden?: boolean }>`
  margin: 0;
  color: var(--muted);
  font-size: var(--font-size-sm);
  font-variant-numeric: tabular-nums;

  ${({ $isHidden }) => $isHidden && hidden};
`;

export const ChoiceColumns = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--space-12) * 4)), 1fr));
  gap: var(--space-3);
`;

export const ChoiceActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-3);
`;

export const ChoiceExplanation = styled.p`
  margin: 0;
  color: var(--text-2);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-snug);
`;
