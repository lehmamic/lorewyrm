import { css, styled } from 'next-yak';
import { Avatar } from 'radix-ui';

import { toneSoft } from '../../styles/tone';
import { AvatarSize } from './avatar-size';
import { Tone } from './tone';

export const AvatarRoot = styled(Avatar.Root)<{ $size: AvatarSize }>`
  position: relative;
  display: inline-grid;
  flex: none;
  place-items: center;
  overflow: hidden;
  border-radius: var(--radius-full);
  background: var(--surface-3);
  vertical-align: middle;
  user-select: none;

  ${({ $size }) =>
    $size === AvatarSize.ExtraSmall &&
    css`
      width: var(--control-height-xs);
      height: var(--control-height-xs);
      font-size: var(--font-size-2xs);
    `}

  ${({ $size }) =>
    $size === AvatarSize.Small &&
    css`
      width: var(--control-height-sm);
      height: var(--control-height-sm);
      font-size: var(--font-size-xs);
    `}

  ${({ $size }) =>
    $size === AvatarSize.Medium &&
    css`
      width: var(--control-height-md);
      height: var(--control-height-md);
      font-size: var(--font-size-sm);
    `}

  ${({ $size }) =>
    $size === AvatarSize.Large &&
    css`
      width: var(--control-height-lg);
      height: var(--control-height-lg);
      font-size: var(--font-size-base);
    `}

  ${({ $size }) =>
    $size === AvatarSize.ExtraLarge &&
    css`
      width: var(--space-16);
      height: var(--space-16);
      font-size: var(--font-size-xl);
    `}
`;

export const AvatarImage = styled(Avatar.Image)`
  width: 100%;
  height: 100%;
  object-fit: cover;
`;

export const AvatarFallback = styled(Avatar.Fallback)<{ $tone: Tone }>`
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  background: ${({ $tone }) => toneSoft($tone, 22)};
  box-shadow: inset 0 0 0 var(--border-width) ${({ $tone }) => toneSoft($tone, 55)};
  color: var(--text);
  font-weight: var(--font-weight-bold);
  letter-spacing: var(--tracking-normal);
  line-height: 1;
`;

export const AvatarGroupRoot = styled.div`
  display: inline-flex;
  align-items: center;

  & > * {
    box-shadow: 0 0 0 var(--focus-ring-width) var(--surface);
  }

  & > * + * {
    margin-left: calc(var(--space-1-5) * -1);
  }
`;
