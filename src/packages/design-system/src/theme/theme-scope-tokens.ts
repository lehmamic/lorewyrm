export type ThemeScopeFill = {
  background: string;
  hover: string;
  text: string;
};

export type ThemeScopeTokens = {
  bg: string;
  surface: string;
  surface2: string;
  surface3: string;
  surfaceOverlay: string;
  hover: string;
  active: string;
  border: string;
  borderStrong: string;
  text: string;
  text2: string;
  muted: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  accent: string;
  accentHover: string;
  accentSoft: string;
  accentText: string;
  brand: string;
  brandSoft: string;
  fill: ThemeScopeFill | null;
};
