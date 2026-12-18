import { styled } from 'next-yak';

export const PollForm = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
`;

export const PollRows = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
`;

export const PollRowItem = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-2);
`;

export const PollRowError = styled.p`
  margin: var(--space-1) 0 0;
  color: var(--danger);
  font-size: var(--font-size-sm);
`;
