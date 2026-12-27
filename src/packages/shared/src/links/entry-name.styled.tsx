import { css, styled } from 'next-yak';

import { quietLink } from '@lorewyrm/design-system';

import { EntryPeekButton } from '../compendium/compendium-entry-link.styled';

export const EntryNameButton = styled(EntryPeekButton)<{ $isInText?: boolean }>`
  ${quietLink};
  letter-spacing: inherit;
  text-transform: inherit;

  ${({ $isInText }) =>
    !$isInText &&
    css`
      @media (pointer: coarse) {
        position: relative;
        min-width: calc(var(--space-12) - var(--space-1));

        &::after {
          content: '';
          position: absolute;
          top: 50%;
          inset-inline: 0;
          height: calc(var(--space-12) - var(--space-1));
          transform: translateY(-50%);
        }
      }
    `}
`;
