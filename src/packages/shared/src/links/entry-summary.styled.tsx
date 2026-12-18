import { styled } from 'next-yak';

export const SummaryRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: min(var(--popover-min-width), 100%);
`;

export const SummaryHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
`;

export const SummaryName = styled.span`
  color: var(--text);
  font-family: var(--font-heading);
  font-size: var(--font-size-md);
  font-weight: var(--font-weight-semibold);
`;
