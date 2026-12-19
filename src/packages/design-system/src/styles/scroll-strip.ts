import { css } from 'next-yak';

export const scrollStrip = css`
  overflow-x: auto;
  scrollbar-width: none;

  &[data-more-start] {
    mask-image: linear-gradient(90deg, transparent, black var(--space-6));
  }

  &[data-more-end] {
    mask-image: linear-gradient(270deg, transparent, black var(--space-6));
  }

  &[data-more-start][data-more-end] {
    mask-image: linear-gradient(
      90deg,
      transparent,
      black var(--space-6),
      black calc(100% - var(--space-6)),
      transparent
    );
  }
`;
