import { css, styled } from 'next-yak';

export const PickerFrame = styled.div<{ $fitsRows?: boolean }>`
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;

  & > [cmdk-root] {
    border: var(--border-width) solid var(--border);
    border-radius: var(--radius-md);
  }

  /* Rows that arrive later must not push away what is below the list. */
  ${({ $fitsRows }) =>
    !$fitsRows &&
    css`
      & [cmdk-list] {
        height: var(--popover-max-height);
      }
    `}
`;
