import type { ReactNode } from 'react';

import { StyledIconTile } from './icon-tile.styled';
import { IconTileSize } from './icon-tile-size';
import { Tone } from './tone';

export type IconTileProps = {
  icon: ReactNode;
  tone?: Tone;
  size?: IconTileSize;
  label?: string;
  className?: string;
};

export function IconTile({ icon, tone = Tone.Neutral, size = IconTileSize.Medium, label, className }: IconTileProps) {
  return (
    <StyledIconTile
      $tone={tone}
      $size={size}
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {icon}
    </StyledIconTile>
  );
}
