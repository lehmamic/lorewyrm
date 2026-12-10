import { css } from 'next-yak';

import { ControlSize } from '../core/control-size';

export const fieldSizeStyles = css`
  &[data-size='${ControlSize.ExtraSmall}'] {
    min-height: var(--control-height-xs);
    padding-block: 0;
    padding-inline: var(--space-1-5);
    border-radius: var(--radius-xs);
    font-size: var(--font-size-xs);
  }

  &[data-size='${ControlSize.Small}'] {
    min-height: var(--control-height-sm);
    padding-block: var(--space-1);
    font-size: var(--font-size-sm);
  }

  &[data-size='${ControlSize.Large}'] {
    min-height: var(--control-height-lg);
    padding-inline: var(--space-3);
    font-size: var(--font-size-md);
  }
`;
