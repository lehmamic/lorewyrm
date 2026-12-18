import { css, styled } from 'next-yak';

import { HeadingFont } from './heading-font';
import type { ThemeScopeFill, ThemeScopeTokens } from './theme-scope-tokens';

const fontFamilies: Record<HeadingFont, string> = {
  sans: 'var(--font-sans)',
  serif: 'var(--font-serif)',
  mono: 'var(--font-mono)',
};

type ThemeScopeRootProps = {
  $tokens: ThemeScopeTokens | null;
  $fill: ThemeScopeFill | null;
  $headingFont: HeadingFont;
};

export const ThemeScopeRoot = styled.div<ThemeScopeRootProps>`
  min-height: 100%;

  ${({ $tokens }) =>
    $tokens &&
    css<ThemeScopeRootProps>`
      --bg: ${({ $tokens }) => $tokens?.bg};
      --surface: ${({ $tokens }) => $tokens?.surface};
      --surface-2: ${({ $tokens }) => $tokens?.surface2};
      --surface-3: ${({ $tokens }) => $tokens?.surface3};
      --surface-overlay: ${({ $tokens }) => $tokens?.surfaceOverlay};
      --hover: ${({ $tokens }) => $tokens?.hover};
      --active: ${({ $tokens }) => $tokens?.active};
      --border: ${({ $tokens }) => $tokens?.border};
      --border-strong: ${({ $tokens }) => $tokens?.borderStrong};
      --text: ${({ $tokens }) => $tokens?.text};
      --text-2: ${({ $tokens }) => $tokens?.text2};
      --muted: ${({ $tokens }) => $tokens?.muted};
      --success: ${({ $tokens }) => $tokens?.success};
      --warning: ${({ $tokens }) => $tokens?.warning};
      --danger: ${({ $tokens }) => $tokens?.danger};
      --info: ${({ $tokens }) => $tokens?.info};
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
      background: var(--bg);
      color: var(--text);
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
`;
