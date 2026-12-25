export type ThemeScopeFill = {
  background: string;
  hover: string;
  text: string;
};

export type ThemeScopeSurface = {
  surface: string;
  surface2: string;
  surface3: string;
  overlay: string;
  hover: string;
  active: string;
  muted: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
};

export type ThemeScopeLines = {
  border: { color: string; strong: string } | null;
  divider: string;
};

export type ThemeScopeHeader = {
  background: string;
  text: string;
};

export type ThemeScopeTokens = {
  accent: string;
  accentHover: string;
  accentSoft: string;
  accentText: string;
  brand: string;
  brandSoft: string;
  fill: ThemeScopeFill | null;
  surface: ThemeScopeSurface | null;
  lines: ThemeScopeLines | null;
  header: ThemeScopeHeader | null;
};
