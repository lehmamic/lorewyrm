import { css, styled } from 'next-yak';

import { focusRing } from '../../styles/focus';
import { PopoverContent } from './popover';

export const InfoPopoverButton = styled.button<{ $isIcon: boolean }>`
  ${focusRing};
  position: relative;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: var(--radius-xs);
  background: none;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  text-align: left;
  text-transform: inherit;
  cursor: pointer;

  ${({ $isIcon }) =>
    $isIcon
      ? css`
          display: inline-flex;
          vertical-align: middle;
        `
      : css`
          text-decoration: underline dotted var(--muted);
          text-underline-offset: var(--underline-offset);

          &:hover,
          &:focus-visible {
            text-decoration-style: solid;
            text-decoration-color: currentcolor;
          }
        `}

  @media (pointer: coarse) {
    &::after {
      content: '';
      position: absolute;
      top: 50%;
      left: 50%;
      width: 100%;
      min-width: calc(var(--space-12) - var(--space-1));
      height: calc(var(--space-12) - var(--space-1));
      transform: translate(-50%, -50%);
    }
  }
`;

export const InfoPopoverPanel = styled(PopoverContent)`
  max-width: min(var(--dialog-width-sm), calc(100vw - var(--space-4)));
  overflow-wrap: anywhere;
  line-height: var(--line-height-normal);
`;

export const InfoPopoverTitle = styled.p`
  margin: 0 0 var(--space-1);
  font-family: var(--font-heading);
  font-weight: var(--font-weight-semibold);
`;
