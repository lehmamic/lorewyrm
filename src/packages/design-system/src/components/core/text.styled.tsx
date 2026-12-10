import { css, styled } from 'next-yak';

import { TextColor, TextSize, TextWeight } from './text-variant';

function sizeValue(size?: TextSize): string {
  switch (size) {
    case TextSize.ExtraSmall:
      return 'var(--font-size-xs)';
    case TextSize.Small:
      return 'var(--font-size-sm)';
    case TextSize.Base:
      return 'var(--font-size-base)';
    case TextSize.Medium:
      return 'var(--font-size-md)';
    case TextSize.Large:
      return 'var(--font-size-lg)';
    default:
      return 'inherit';
  }
}

function colorValue(color?: TextColor): string {
  switch (color) {
    case TextColor.Default:
      return 'var(--text)';
    case TextColor.Secondary:
      return 'var(--text-2)';
    case TextColor.Muted:
      return 'var(--muted)';
    case TextColor.Accent:
      return 'var(--accent-text)';
    case TextColor.Success:
      return 'var(--success)';
    case TextColor.Warning:
      return 'var(--warning)';
    case TextColor.Danger:
      return 'var(--danger)';
    default:
      return 'inherit';
  }
}

function weightValue(weight?: TextWeight): string {
  switch (weight) {
    case TextWeight.Regular:
      return 'var(--font-weight-regular)';
    case TextWeight.Medium:
      return 'var(--font-weight-medium)';
    case TextWeight.Semibold:
      return 'var(--font-weight-semibold)';
    case TextWeight.Bold:
      return 'var(--font-weight-bold)';
    default:
      return 'inherit';
  }
}

export type TextStyleProps = {
  $size?: TextSize;
  $color?: TextColor;
  $weight?: TextWeight;
  $truncate?: boolean;
  $clamp?: number;
  $numeric?: boolean;
  $caption?: boolean;
};

const textStyles = css<TextStyleProps>`
  margin: 0;
  min-width: 0;
  font-size: ${({ $size }) => sizeValue($size)};
  color: ${({ $color }) => colorValue($color)};
  font-weight: ${({ $weight }) => weightValue($weight)};
  overflow-wrap: break-word;

  ${({ $truncate }) =>
    $truncate &&
    css`
      display: block;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    `}

  ${({ $clamp }) =>
    $clamp !== undefined &&
    css<TextStyleProps>`
      display: -webkit-box;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: ${({ $clamp }) => String($clamp)};
    `}

  ${({ $numeric }) =>
    $numeric &&
    css`
      font-variant-numeric: tabular-nums;
    `}

  ${({ $caption }) =>
    $caption &&
    css`
      font-size: var(--font-size-2xs);
      font-weight: var(--font-weight-semibold);
      letter-spacing: var(--tracking-wide);
      text-transform: uppercase;
      color: var(--muted);
    `}
`;

export const TextParagraph = styled.p<TextStyleProps>`
  ${textStyles};
`;

export const TextSpan = styled.span<TextStyleProps>`
  ${textStyles};
`;

export const TextDiv = styled.div<TextStyleProps>`
  ${textStyles};
`;
