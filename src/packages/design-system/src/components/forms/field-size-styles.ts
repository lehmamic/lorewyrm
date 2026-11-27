import { css } from 'next-yak';

export const fieldSizeStyles = css`
  &[data-size='sm'] {
    min-height: var(--control-height-sm);
    padding-block: var(--space-1);
    font-size: var(--font-size-sm);
  }

  &[data-size='lg'] {
    min-height: var(--control-height-lg);
    padding-inline: var(--space-3);
    font-size: var(--font-size-md);
  }
`;
