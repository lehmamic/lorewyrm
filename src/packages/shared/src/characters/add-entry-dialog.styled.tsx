import { styled } from 'next-yak';

export const EntrySectionGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);

  &:not(:first-child) {
    margin-top: var(--space-2);
  }
`;
