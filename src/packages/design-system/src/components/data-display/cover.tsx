import type { ReactNode } from 'react';

import { CoverImage, CoverOverlay, CoverRoot } from './cover.styled';
import type { CoverColor } from './cover-color';
import { CoverSize } from './cover-size';

export type CoverProps = {
  color: CoverColor;
  imageUrl?: string | null;
  size?: CoverSize;
  hasStrongScrim?: boolean;
  children?: ReactNode;
  className?: string;
};

export function Cover({ color, imageUrl, size = CoverSize.Card, hasStrongScrim, children, className }: CoverProps) {
  const showsImage = Boolean(imageUrl) && size !== CoverSize.Dot;

  return (
    <CoverRoot
      $color={color}
      $size={size}
      className={className}
      data-color={color}
      aria-hidden={children ? undefined : true}
    >
      {showsImage && imageUrl && <CoverImage src={imageUrl} alt="" loading="lazy" decoding="async" />}
      {children && size !== CoverSize.Dot && <CoverOverlay $hasStrongScrim={hasStrongScrim}>{children}</CoverOverlay>}
    </CoverRoot>
  );
}
