import { CoverColor } from '@lorewyrm/design-system';

export type AppearanceColor = 'SLATE' | 'RED' | 'AMBER' | 'EMERALD' | 'TEAL' | 'SKY' | 'INDIGO' | 'VIOLET' | 'ROSE';

const known = new Set<string>(Object.values(CoverColor));

export function toCoverColor(color: string | null | undefined): CoverColor {
  const lower = (color ?? '').toLowerCase();

  return known.has(lower) ? (lower as CoverColor) : CoverColor.Indigo;
}

export function toAppearanceColor(color: CoverColor): AppearanceColor {
  return color.toUpperCase() as AppearanceColor;
}
