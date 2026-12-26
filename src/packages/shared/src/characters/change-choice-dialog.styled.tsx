import { styled } from 'next-yak';

export const ChangeChoiceContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
`;

export const ChangeChoiceList = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
`;

export const ChangeFollowUp = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
  padding-inline-start: var(--space-4);
  border-inline-start: var(--border-width) solid var(--divider);
`;
