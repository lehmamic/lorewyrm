import { styled } from 'next-yak';

export const AddCombatantRoot = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--space-3);

  & > :not(button) {
    align-self: stretch;
  }
`;
