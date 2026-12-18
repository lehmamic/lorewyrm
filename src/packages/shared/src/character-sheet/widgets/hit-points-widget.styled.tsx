import { styled } from 'next-yak';

export const HitPointPanel = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-width: 0;
`;

export const HitPointActions = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
`;

export const HitPointButtons = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
`;
