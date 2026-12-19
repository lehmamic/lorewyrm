export type ThemeScopeFill = {
  background: string;
  hover: string;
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
};
