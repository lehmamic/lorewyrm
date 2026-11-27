import { css, styled } from 'next-yak';
import { LogoSize } from './logo-size';

const height = (size: LogoSize) => {
  if (size === LogoSize.Small) {
    return 'var(--space-5)';
  }

  if (size === LogoSize.Large) {
    return 'var(--space-10)';
  }

  if (size === LogoSize.ExtraLarge) {
    return 'var(--space-16)';
  }

  return 'var(--space-7)';
};

export const StyledLogo = styled.svg<{ $size: LogoSize }>`
  display: inline-block;
  flex: none;
  width: auto;
  height: ${({ $size }) => height($size)};
  color: var(--text);
  fill: currentColor;
`;

export const WordmarkSuffix = styled.path`
  fill: var(--muted);
`;

export const StyledLogoTile = styled.span<{ $size: LogoSize }>`
  display: inline-grid;
  flex: none;
  place-items: center;
  width: ${({ $size }) => height($size)};
  height: ${({ $size }) => height($size)};
  border-radius: var(--radius-md);
  background: var(--grad-brand);
  color: var(--on-accent);

  & svg {
    width: 76%;
    height: 76%;
    fill: currentColor;
  }

  ${({ $size }) =>
    $size === LogoSize.Small &&
    css`
      border-radius: var(--radius-xs);

      & svg {
        width: 88%;
        height: 88%;
      }
    `}

  ${({ $size }) =>
    $size === LogoSize.ExtraLarge &&
    css`
      border-radius: var(--radius-xl);
    `}
`;
