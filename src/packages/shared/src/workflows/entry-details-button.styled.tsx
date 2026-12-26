import { styled } from 'next-yak';

import { IconButton } from '@lorewyrm/design-system';

export const DetailsButton = styled(IconButton)`
  @media (pointer: coarse) {
    &::after {
      content: '';
      position: absolute;
      top: 50%;
      left: 50%;
      width: calc(var(--space-12) - var(--space-1));
      height: calc(var(--space-12) - var(--space-1));
      transform: translate(-50%, -50%);
    }
  }
`;
