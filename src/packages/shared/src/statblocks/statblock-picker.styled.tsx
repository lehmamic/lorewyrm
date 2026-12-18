import { styled } from 'next-yak';

export const PickerFrame = styled.div`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;

  & > [cmdk-root] {
    border: var(--border-width) solid var(--border);
    border-radius: var(--radius-md);
  }
`;
