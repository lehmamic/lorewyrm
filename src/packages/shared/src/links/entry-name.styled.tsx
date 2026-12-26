import { css, styled } from 'next-yak';

import { EntryPeekButton } from '../compendium/compendium-entry-link.styled';

export const EntryNameButton = styled(EntryPeekButton)<{ $isInText?: boolean }>`
  color: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  text-decoration-color: transparent;

  &:hover,
  &:focus-visible {
    text-decoration-color: currentcolor;
  }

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
