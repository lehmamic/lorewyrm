import { css } from 'next-yak';

export const fieldTouchStyles = css`
  @media (pointer: coarse) {
    & input,
    & button[role='combobox'] {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }
`;
