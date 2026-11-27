import { logoMarkPath, logoMarkSmallPath, wordmarkLorePath, wordmarkWidth, wordmarkWyrmPath } from './logo-paths';
import { LogoSize } from './logo-size';
import { LogoVariant } from './logo-variant';
import { StyledLogo, StyledLogoTile, WordmarkSuffix } from './logo.styled';

export type LogoProps = {
  label: string;
  variant?: LogoVariant;
  size?: LogoSize;
  className?: string;
};

export function Logo({ label, variant = LogoVariant.Full, size = LogoSize.Medium, className }: LogoProps) {
  const markPath = size === LogoSize.Small ? logoMarkSmallPath : logoMarkPath;

  if (variant === LogoVariant.Tile) {
    return (
      <StyledLogoTile $size={size} className={className} role="img" aria-label={label}>
        <svg viewBox="0 0 64 64" aria-hidden focusable="false">
          <path fillRule="evenodd" d={markPath} />
        </svg>
      </StyledLogoTile>
    );
  }

  if (variant === LogoVariant.Mark) {
    return (
      <StyledLogo $size={size} className={className} viewBox="0 0 64 64" role="img" aria-label={label} focusable="false">
        <path fillRule="evenodd" d={markPath} />
      </StyledLogo>
    );
  }

  return (
    <StyledLogo
      $size={size}
      className={className}
      viewBox={`0 0 ${80 + wordmarkWidth} 64`}
      role="img"
      aria-label={label}
      focusable="false"
    >
      <path fillRule="evenodd" d={markPath} />
      <g transform="translate(80 43)">
        <path d={wordmarkLorePath} />
        <WordmarkSuffix d={wordmarkWyrmPath} />
      </g>
    </StyledLogo>
  );
}
