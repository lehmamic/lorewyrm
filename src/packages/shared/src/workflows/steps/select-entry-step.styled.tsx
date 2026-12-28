import { styled } from 'next-yak';

export const PickerFrame = styled.div`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--space-3);
  min-width: 0;

  & > button {
    align-self: flex-start;

    @media (pointer: coarse) {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;
