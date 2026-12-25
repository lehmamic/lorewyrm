import { css, styled } from 'next-yak';

import { HeadingFont } from './heading-font';
import type {
  ThemeScopeFill,
  ThemeScopeHeader,
  ThemeScopeLines,
  ThemeScopeSurface,
  ThemeScopeTokens,
} from './theme-scope-tokens';

const fontFamilies: Record<HeadingFont, string> = {
  sans: 'var(--font-sans)',
  serif: 'var(--font-serif)',
  mono: 'var(--font-mono)',
};

type ThemeScopeRootProps = {
  $tokens: ThemeScopeTokens | null;
  $fill: ThemeScopeFill | null;
  $surface: ThemeScopeSurface | null;
  $lines: ThemeScopeLines | null;
  $header: ThemeScopeHeader | null;
  $headingFont: HeadingFont;
};

export const ThemeScopeRoot = styled.div<ThemeScopeRootProps>`
  ${({ $tokens }) =>
    !$tokens &&
    css`
      display: contents;
    `}

  ${({ $tokens }) =>
    $tokens &&
    css<ThemeScopeRootProps>`
      --accent: ${({ $tokens }) => $tokens?.accent};
      --accent-hover: ${({ $tokens }) => $tokens?.accentHover};
      --accent-soft: ${({ $tokens }) => $tokens?.accentSoft};
      --accent-text: ${({ $tokens }) => $tokens?.accentText};
      --brand: ${({ $tokens }) => $tokens?.brand};
      --brand-soft: ${({ $tokens }) => $tokens?.brandSoft};
      --focus-ring-color: var(--accent);
      --focus-halo: 0 0 0 3px var(--accent-soft);
      --shadow-popover: var(--shadow-md), 0 0 0 1px var(--accent-soft);
      --shadow-popover-accent: var(--shadow-popover);
      --font-heading: ${({ $headingFont }) => fontFamilies[$headingFont]};
      --print-heading-font: ${({ $headingFont }) => fontFamilies[$headingFont]};
    `}

  ${({ $fill }) =>
    $fill &&
    css<ThemeScopeRootProps>`
      --on-accent: ${({ $fill }) => $fill?.text};
      --grad-brand: linear-gradient(${({ $fill }) => $fill?.background}, ${({ $fill }) => $fill?.background});
      --grad-brand-hover: linear-gradient(${({ $fill }) => $fill?.hover}, ${({ $fill }) => $fill?.hover});
      --shadow-brand: 0 2px 10px var(--accent-soft);
      --shadow-brand-strong: 0 4px 14px var(--accent-soft);
    `}

  ${({ $surface }) =>
    $surface &&
    css<ThemeScopeRootProps>`
      --surface: ${({ $surface }) => $surface?.surface};
      --surface-2: ${({ $surface }) => $surface?.surface2};
      --surface-3: ${({ $surface }) => $surface?.surface3};
      --surface-overlay: ${({ $surface }) => $surface?.overlay};
      --hover: ${({ $surface }) => $surface?.hover};
      --active: ${({ $surface }) => $surface?.active};
      --muted: ${({ $surface }) => $surface?.muted};
      --success: ${({ $surface }) => $surface?.success};
      --warning: ${({ $surface }) => $surface?.warning};
      --danger: ${({ $surface }) => $surface?.danger};
      --info: ${({ $surface }) => $surface?.info};
    `}

  ${({ $lines }) =>
    $lines &&
    css<ThemeScopeRootProps>`
      --divider: ${({ $lines }) => $lines?.divider};
      --print-title-line: ${({ $lines }) => $lines?.divider};
      --print-divider: ${({ $lines }) => $lines?.divider};
      --print-divider-strong: ${({ $lines }) => $lines?.divider};
      --print-row-line: ${({ $lines }) => $lines?.divider};
    `}

  ${({ $lines }) =>
    $lines?.border &&
    css<ThemeScopeRootProps>`
      --border: ${({ $lines }) => $lines?.border?.color};
      --border-strong: ${({ $lines }) => $lines?.border?.strong};
      --print-frame-border: ${({ $lines }) => $lines?.border?.color};
      --print-card-border: ${({ $lines }) => $lines?.border?.color};
    `}

  ${({ $header }) =>
    $header &&
    css<ThemeScopeRootProps>`
      --header-bg: ${({ $header }) => $header?.background};
      --header-text: ${({ $header }) => $header?.text};
      --header-padding: var(--space-1) var(--space-2);
      --print-header-bg: ${({ $header }) => $header?.background};
      --print-header-text: ${({ $header }) => $header?.text};
      --print-header-padding: var(--print-space-xs) var(--print-space-sm);
    `}
`;
