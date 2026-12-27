import { css } from 'next-yak';

export const quietLink = css`
  border-radius: var(--radius-xs);
  color: inherit;
  text-decoration: underline dotted var(--muted);
  text-underline-offset: var(--underline-offset);

  &:hover,
  &:focus-visible {
    text-decoration-color: currentcolor;
  }
`;
