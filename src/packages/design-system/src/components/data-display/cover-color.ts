export const CoverColor = {
  Slate: 'slate' as CoverColor,
  Red: 'red' as CoverColor,
  Amber: 'amber' as CoverColor,
  Emerald: 'emerald' as CoverColor,
  Teal: 'teal' as CoverColor,
  Sky: 'sky' as CoverColor,
  Indigo: 'indigo' as CoverColor,
  Violet: 'violet' as CoverColor,
  Rose: 'rose' as CoverColor,
};
export type CoverColor = 'slate' | 'red' | 'amber' | 'emerald' | 'teal' | 'sky' | 'indigo' | 'violet' | 'rose';

export const coverColors: CoverColor[] = Object.values(CoverColor);

const gradients: Record<CoverColor, string> = {
  slate: 'var(--cover-slate)',
  red: 'var(--cover-red)',
  amber: 'var(--cover-amber)',
  emerald: 'var(--cover-emerald)',
  teal: 'var(--cover-teal)',
  sky: 'var(--cover-sky)',
  indigo: 'var(--cover-indigo)',
  violet: 'var(--cover-violet)',
  rose: 'var(--cover-rose)',
};

const solids: Record<CoverColor, string> = {
  slate: 'var(--cover-slate-solid)',
  red: 'var(--cover-red-solid)',
  amber: 'var(--cover-amber-solid)',
  emerald: 'var(--cover-emerald-solid)',
  teal: 'var(--cover-teal-solid)',
  sky: 'var(--cover-sky-solid)',
  indigo: 'var(--cover-indigo-solid)',
  violet: 'var(--cover-violet-solid)',
  rose: 'var(--cover-rose-solid)',
};

export function coverGradient(color: CoverColor): string {
  return gradients[color];
}

export function coverSolid(color: CoverColor): string {
  return solids[color];
}
