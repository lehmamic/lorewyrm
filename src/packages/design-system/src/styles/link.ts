import { css } from 'next-yak';

export const quietLink = css`
  border-radius: var(--radius-xs);
  color: inherit;
  text-decoration: underline dotted color-mix(in srgb, currentcolor 65%, transparent);
  text-underline-offset: var(--underline-offset);

  &:hover,
  &:focus-visible {
    text-decoration-color: currentcolor;
  }
`;
