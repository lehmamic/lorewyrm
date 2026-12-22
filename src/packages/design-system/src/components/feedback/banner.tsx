import { X } from 'lucide-react';
import { type ReactNode, useId } from 'react';

import { IconButton } from '../core/icon-button';
import { IconTile } from '../core/icon-tile';
import { IconTileSize } from '../core/icon-tile-size';
import { Tone } from '../core/tone';
import { BannerBody, BannerDescription, BannerText, BannerTitle, StyledBanner } from './banner.styled';

export type BannerProps = {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  onDismiss: () => void;
  dismissLabel: string;
};

export function Banner({ icon, title, description, action, onDismiss, dismissLabel }: BannerProps) {
  const titleId = useId();

  return (
    <StyledBanner aria-labelledby={titleId}>
      {icon && <IconTile icon={icon} tone={Tone.Accent} size={IconTileSize.ExtraLarge} />}
      <BannerBody>
        <BannerText>
          <BannerTitle id={titleId}>{title}</BannerTitle>
          {description && <BannerDescription>{description}</BannerDescription>}
        </BannerText>
        {action}
      </BannerBody>
      <IconButton label={dismissLabel} icon={<X aria-hidden />} onClick={onDismiss} />
    </StyledBanner>
  );
}
