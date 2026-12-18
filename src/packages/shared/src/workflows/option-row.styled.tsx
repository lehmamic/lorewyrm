import { styled } from 'next-yak';

export const OptionRow = styled.div`
  display: flex;
  align-items: center;
  gap: var(--space-1);
  min-width: 0;

  & > :first-child {
    flex: 1;
    min-width: 0;
  }
`;
