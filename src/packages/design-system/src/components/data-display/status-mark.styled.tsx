import { css, styled } from 'next-yak';

import { focusRing } from '../../styles/focus';
import { toneColor, toneSoft } from '../../styles/tone';
import { Tone } from '../core/tone';

const markFrame = css<{ $tone: Tone }>`
  display: inline-flex;
  align-items: center;
  gap: var(--space-1-5);
  max-width: 100%;
  min-height: var(--control-height-md);
  padding: var(--space-1) var(--space-3);
  border: var(--border-width) solid
    ${({ $tone }) => ($tone === Tone.Neutral ? 'var(--border-strong)' : toneSoft($tone, 55))};
  border-radius: var(--radius-full);
  background: ${({ $tone }) => toneSoft($tone)};
  color: var(--text);
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  line-height: var(--line-height-tight);

  & > svg {
    flex: none;
    width: var(--icon-size-md);
    height: var(--icon-size-md);
    color: ${({ $tone }) => ($tone === Tone.Neutral ? 'var(--muted)' : toneColor($tone))};
  }

  @media (pointer: coarse) {
    min-height: calc(var(--space-12) - var(--space-1));
  }
`;

export const StatusMarkRoot = styled.span<{ $tone: Tone }>`
  ${markFrame};
`;

export const StatusMarkButton = styled.button<{ $tone: Tone }>`
  ${markFrame};
  cursor: pointer;
  transition: var(--transition-colors);
  ${focusRing};

  &:hover {
    border-color: ${({ $tone }) => ($tone === Tone.Neutral ? 'var(--muted)' : toneColor($tone))};
  }
`;

export const StatusMarkGroup = styled.span`
  display: inline-flex;
  max-width: 100%;
  min-width: 0;

  & > :first-child {
    min-width: 0;
    border-start-end-radius: 0;
    border-end-end-radius: 0;
  }
`;

export const StatusMarkRemove = styled.button<{ $tone: Tone }>`
  ${markFrame};
  position: relative;
  flex: none;
  justify-content: center;
  min-width: var(--control-height-md);
  margin-inline-start: calc(-1 * var(--border-width));
  padding: 0;
  border-start-start-radius: 0;
  border-end-start-radius: 0;
  cursor: pointer;
  transition: var(--transition-colors);
  ${focusRing};

  &:hover {
    border-color: ${({ $tone }) => ($tone === Tone.Neutral ? 'var(--muted)' : toneColor($tone))};
  }

  &:focus-visible {
    z-index: 1;
  }

  @media (pointer: coarse) {
    min-width: calc(var(--space-12) - var(--space-1));
  }
`;

export const StatusMarkLabel = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;
