import { styled } from 'next-yak';

export const StatusControl = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin-bottom: var(--space-4);
`;

export const StatusLabel = styled.span`
  color: var(--muted);
  font-size: var(--font-size-sm);
`;

export const StatusActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
`;
