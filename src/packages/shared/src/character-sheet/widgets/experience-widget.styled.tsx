import { styled } from 'next-yak';

export const ProgressPanel = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const ProgressRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-1) var(--space-2);
`;

export const ProgressTitle = styled.span`
  color: var(--text);
  font-size: var(--font-size-xl);
  font-weight: var(--font-weight-bold);
`;
