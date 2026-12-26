import { styled } from 'next-yak';

import { focusRing } from '../../styles/focus';
import { toneColor, toneSoft } from '../../styles/tone';
import { Tone } from '../core/tone';

export const TagRoot = styled.span<{ $tone: Tone }>`
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-1);
  max-width: 100%;
  min-height: var(--control-height-xs);
  padding: 0 var(--space-2);
  border-radius: var(--radius-xs);
  background: ${({ $tone }) => toneSoft($tone)};
  color: ${({ $tone }) => toneColor($tone)};
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-medium);
  line-height: var(--line-height-tight);

  &:has(> button) {
    padding-right: var(--space-0-5);
  }

  @media (pointer: coarse) {
    &:has(> span > button, > span > a) {
      min-height: calc(var(--space-12) - var(--space-1));
    }
  }

  & > svg {
    flex: none;
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
  }
`;

export const TagLabel = styled.span<{ $isWrapping: boolean }>`
  min-width: 0;
  overflow: hidden;
  overflow-wrap: anywhere;
  text-overflow: ellipsis;
  white-space: ${({ $isWrapping }) => ($isWrapping ? 'normal' : 'nowrap')};

  &:has(> button, > a) {
    overflow: visible;
    white-space: normal;
  }
`;

export const TagRemove = styled.button`
  display: inline-grid;
  flex: none;
  place-items: center;
  width: var(--space-4);
  height: var(--space-4);
  padding: 0;
  border: 0;
  border-radius: var(--radius-xs);
  background: transparent;
  color: inherit;
  opacity: 0.7;
  cursor: pointer;
  transition:
    opacity var(--duration-fast) var(--ease-out),
    background-color var(--duration-fast) var(--ease-out);

  &:hover {
    background: var(--hover);
    opacity: 1;
  }

  ${focusRing};

  @media (pointer: coarse) {
    width: calc(var(--space-12) - var(--space-1));
    height: calc(var(--space-12) - var(--space-1));
  }

  & svg {
    width: var(--icon-size-xs);
    height: var(--icon-size-xs);
  }
`;
