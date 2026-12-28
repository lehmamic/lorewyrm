import { styled } from 'next-yak';

export const ChoiceRoot = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  padding: var(--space-3);
  border: 1px solid var(--info);
  border-radius: var(--radius-md);
  background: var(--info-soft);
`;

export const ChoiceButtons = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
`;
