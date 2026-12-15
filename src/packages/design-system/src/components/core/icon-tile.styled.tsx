import { css, styled } from 'next-yak';

import { toneColor, toneSoft } from '../../styles/tone';
import { IconTileSize } from './icon-tile-size';
import { Tone } from './tone';

export const StyledIconTile = styled.span<{ $tone: Tone; $size: IconTileSize }>`
  display: inline-grid;
  flex: none;
  place-items: center;
  border-radius: var(--radius-sm);
  background: ${({ $tone }) => toneSoft($tone)};
  color: ${({ $tone }) => ($tone === Tone.Neutral ? 'var(--muted)' : toneColor($tone))};

  ${({ $size }) =>
    $size === IconTileSize.Small &&
    css`
      width: var(--space-5);
      height: var(--space-5);
      border-radius: var(--radius-xs);

      & svg {
        width: var(--icon-size-xs);
        height: var(--icon-size-xs);
      }
    `}

  ${({ $size }) =>
    $size === IconTileSize.Medium &&
    css`
      width: var(--space-6);
      height: var(--space-6);

      & svg {
        width: var(--icon-size-sm);
        height: var(--icon-size-sm);
      }
    `}

  ${({ $size }) =>
    $size === IconTileSize.Large &&
    css`
      width: var(--space-8);
      height: var(--space-8);
      border-radius: var(--radius-md);

      & svg {
        width: var(--icon-size-md);
        height: var(--icon-size-md);
      }
    `}

  ${({ $size }) =>
    $size === IconTileSize.ExtraLarge &&
    css`
      width: var(--space-10);
      height: var(--space-10);
      border-radius: var(--radius-md);

      & svg {
        width: var(--icon-size-lg);
        height: var(--icon-size-lg);
      }
    `}
`;
