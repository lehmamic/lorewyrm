import { styled } from 'next-yak';

export const PeekCharacter = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
`;

export const PeekIdentity = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-3);
`;
