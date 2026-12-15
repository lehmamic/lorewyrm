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
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--text);

  & svg {
    width: 82%;
    height: 82%;
    fill: currentColor;
  }

  ${({ $size }) =>
    $size === LogoSize.Small &&
    css`
      border-radius: var(--radius-xs);

      & svg {
        width: 92%;
        height: 92%;
      }
    `}

  ${({ $size }) =>
    $size === LogoSize.ExtraLarge &&
    css`
      border-radius: var(--radius-xl);
    `}
`;
