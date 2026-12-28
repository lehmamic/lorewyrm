import { styled } from 'next-yak';

export const ReceivedList = styled.ul`
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  margin: 0;
  padding: 0;
  list-style: none;
  overflow-wrap: anywhere;
`;

export const ReceivedOrigin = styled.span`
  color: var(--muted);
`;
