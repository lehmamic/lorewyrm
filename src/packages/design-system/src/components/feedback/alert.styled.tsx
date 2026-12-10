import { styled } from 'next-yak';

import { toneColor, toneSoft } from '../../styles/tone';
import type { Tone } from '../core/tone';

type AlertStyleProps = {
  $tone: Tone;
};

export const StyledAlert = styled.div<AlertStyleProps>`
  display: flex;
  align-items: flex-start;
  gap: var(--space-2-5);
  padding: var(--space-2-5) var(--space-3);
  border: var(--border-width) solid ${({ $tone }) => toneSoft($tone, 32)};
  border-radius: var(--radius-md);
  background: ${({ $tone }) => toneSoft($tone, 10)};
  color: var(--text);
  font-size: var(--font-size-sm);
  line-height: var(--line-height-snug);
`;

export const AlertIcon = styled.span<AlertStyleProps>`
  display: inline-flex;
  flex: none;
  padding-top: var(--space-px);
  color: ${({ $tone }) => toneColor($tone)};

  & > svg {
    width: var(--icon-size-md);
    height: var(--icon-size-md);
  }
`;

export const AlertBody = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--space-0-5);
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const AlertTitle = styled.div<AlertStyleProps>`
  color: ${({ $tone }) => toneColor($tone)};
  font-weight: var(--font-weight-semibold);
`;

export const AlertDescription = styled.div`
  color: var(--text-2);
`;

export const AlertAction = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: var(--space-2);
  align-self: center;
`;
