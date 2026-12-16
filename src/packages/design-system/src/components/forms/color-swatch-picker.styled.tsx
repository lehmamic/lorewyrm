import { styled } from 'next-yak';
import { RadioGroup } from 'radix-ui';

import { focusRing } from '../../styles/focus';
import { type CoverColor, coverGradient } from '../data-display/cover-color';

export const SwatchGroup = styled(RadioGroup.Root)`
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
`;

export const Swatch = styled(RadioGroup.Item)<{ $color: CoverColor }>`
  display: grid;
  place-items: center;
  width: var(--control-height-md);
  height: var(--control-height-md);
  padding: 0;
  border: var(--border-width-thick) solid transparent;
  border-radius: var(--radius-full);
  background: ${({ $color }) => coverGradient($color)};
  color: var(--on-accent);
  cursor: pointer;
  transition: var(--transition-colors);
  ${focusRing};

  &[data-state='checked'] {
    border-color: var(--text);
  }

  & svg {
    width: var(--icon-size-sm);
    height: var(--icon-size-sm);
  }
`;
